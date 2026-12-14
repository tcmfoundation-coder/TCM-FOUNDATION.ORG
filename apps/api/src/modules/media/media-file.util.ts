import { BadRequestException } from '@nestjs/common';
import { MediaType } from '@prisma/client';
import { MEDIA_SIZE_LIMITS, MIME_TO_MEDIA_TYPE } from './media.constants';

/**
 * Server-side content verification for uploads.
 *
 * `file.mimetype` from multer is whatever the browser claimed, derived from
 * the filename extension the user (or an attacker) chose. Nothing in this
 * module reads that value without checking it against the bytes first: a file
 * named `report.pdf` containing an executable, or a `.jpg` that is really an
 * SVG with a script in it, must not be accepted as the type it claims.
 */

interface SniffResult {
  /** MIME types this signature could legitimately be, most specific first. */
  mimes: string[];
  /** Human-readable name of what the bytes actually are. */
  label: string;
}

const startsWith = (buf: Buffer, bytes: number[], offset = 0) =>
  buf.length >= offset + bytes.length &&
  bytes.every((b, i) => buf[offset + i] === b);

const asciiAt = (buf: Buffer, offset: number, text: string) =>
  buf.length >= offset + text.length &&
  buf.subarray(offset, offset + text.length).toString('latin1') === text;

/**
 * Identifies a file from its leading bytes. Returns null when the content is
 * not one of the formats this app is willing to store, and a candidate list
 * when one signature genuinely covers several allowed types (MP4 and QuickTime
 * share the ISO base media file container, and `.zip` covers every OOXML
 * document even though only .docx is accepted).
 */
export function sniffContentType(buf: Buffer): SniffResult | null {
  if (startsWith(buf, [0xff, 0xd8, 0xff]))
    return { mimes: ['image/jpeg'], label: 'JPEG image' };
  if (startsWith(buf, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
    return { mimes: ['image/png'], label: 'PNG image' };
  if (asciiAt(buf, 0, 'GIF87a') || asciiAt(buf, 0, 'GIF89a'))
    return { mimes: ['image/gif'], label: 'GIF image' };
  if (asciiAt(buf, 0, 'RIFF') && asciiAt(buf, 8, 'WEBP'))
    return { mimes: ['image/webp'], label: 'WebP image' };
  if (asciiAt(buf, 0, '%PDF'))
    return { mimes: ['application/pdf'], label: 'PDF document' };
  if (startsWith(buf, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]))
    return { mimes: ['application/msword'], label: 'legacy Office document' };
  if (startsWith(buf, [0x1a, 0x45, 0xdf, 0xa3]))
    return { mimes: ['video/webm'], label: 'WebM video' };
  if (asciiAt(buf, 4, 'ftyp'))
    return {
      mimes: ['video/mp4', 'video/quicktime'],
      label: 'MP4/QuickTime video',
    };
  // OOXML (.docx) is a zip; the zip signature alone would also accept an
  // .xlsx, .pptx or an ordinary archive, so require the word-processing part
  // names that only a .docx carries. They appear in the local file headers
  // and the central directory, so scanning the whole buffer is reliable.
  if (startsWith(buf, [0x50, 0x4b, 0x03, 0x04])) {
    if (buf.includes('word/document.xml', 0, 'latin1')) {
      return {
        mimes: [
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        ],
        label: 'Word document (.docx)',
      };
    }
    return { mimes: [], label: 'zip archive' };
  }
  const svg = sniffSvg(buf);
  if (svg) return { mimes: ['image/svg+xml'], label: 'SVG image' };
  return null;
}

/** Skips a BOM, leading whitespace and an `<?xml ?>` prolog to find the root element. */
function sniffSvg(buf: Buffer): boolean {
  const head = buf
    .subarray(0, 1024)
    .toString('utf8')
    .replace(/^\uFEFF/, '')
    .trimStart();
  if (!head.startsWith('<')) return false;
  const withoutProlog = head
    .replace(/^<\?xml[\s\S]*?\?>\s*/, '')
    .replace(/<!DOCTYPE[^>]*>\s*/i, '');
  return /^<svg(\s|>)/i.test(withoutProlog);
}

// Scripts, event handlers and javascript: URLs turn a stored SVG into stored
// XSS the moment anything renders it outside an <img> element — an inline
// preview, a future <object>, or the raw URL opened in a tab. External entity
// declarations and references to other documents make the viewer's browser
// fetch something the site never intended to publish. Rather than a partial
// sanitiser that can be evaded, an SVG containing any of these is refused
// outright; plain vector artwork — including `<use href="#fragment">`
// references inside the same document — passes.
const UNSAFE_SVG_PATTERNS: Array<{ pattern: RegExp; name: string }> = [
  { pattern: /<\s*script/i, name: 'script elements' },
  { pattern: /\son[a-z]+\s*=/i, name: 'event handler attributes' },
  { pattern: /javascript\s*:/i, name: 'javascript: URLs' },
  { pattern: /<!ENTITY/i, name: 'entity declarations' },
  { pattern: /<\s*foreignObject/i, name: 'embedded HTML content' },
  { pattern: /<\s*XInclude\b/i, name: 'XInclude references' },
  {
    pattern:
      /\b(?:xlink:)?href\s*=\s*["']\s*(?:https?:|\/\/|data:|file:|[^"']*\.svg)/i,
    name: 'references to other documents',
  },
];

/**
 * Verifies the bytes, applies the per-category size limit, and returns the
 * MediaType plus the MIME type to persist. `declaredMimetype` is used only to
 * disambiguate signatures that legitimately cover several allowed types.
 */
export function classifyUpload(
  buffer: Buffer,
  declaredMimetype: string,
): { mediaType: MediaType; mimeType: string } {
  if (declaredMimetype === 'image/svg+xml') {
    const text = buffer.subarray(0, 512 * 1024).toString('utf8');
    if (!sniffSvg(buffer)) {
      throw new BadRequestException(
        'This file claims to be an SVG image but does not contain SVG markup',
      );
    }
    const unsafe = UNSAFE_SVG_PATTERNS.find(({ pattern }) =>
      pattern.test(text),
    );
    if (unsafe) {
      throw new BadRequestException(
        `This SVG was rejected because it contains ${unsafe.name}. Export it as PNG or JPG instead.`,
      );
    }
    return { mediaType: MediaType.IMAGE, mimeType: 'image/svg+xml' };
  }

  const sniffed = sniffContentType(buffer);
  if (!sniffed || sniffed.mimes.length === 0) {
    throw new BadRequestException(
      sniffed
        ? `This file is a ${sniffed.label}, which this site does not accept.`
        : 'This file could not be recognised. Its content does not match any supported format.',
    );
  }

  // A declared type that contradicts the bytes is a spoof, not a mismatch of
  // ours to guess at: refuse it and say which of the two was wrong.
  if (!sniffed.mimes.includes(declaredMimetype)) {
    throw new BadRequestException(
      `This file's content is a ${sniffed.label}, not the ${declaredMimetype || 'unknown type'} the browser reported.`,
    );
  }

  const mimeType = declaredMimetype;
  const mediaType = MIME_TO_MEDIA_TYPE[mimeType];
  if (!mediaType) {
    throw new BadRequestException(`Unsupported file type: ${mimeType}`);
  }
  const limit = MEDIA_SIZE_LIMITS[mediaType];
  if (buffer.length === 0) {
    throw new BadRequestException('This file is empty.');
  }
  if (buffer.length > limit) {
    throw new BadRequestException(
      `This file is too large. ${mediaType.toLowerCase()} uploads are limited to ${Math.round(limit / (1024 * 1024))} MB.`,
    );
  }
  return { mediaType, mimeType };
}
