import { MediaType } from '@prisma/client';

// ---------------------------------------------------------------------------
// Size limits
// ---------------------------------------------------------------------------
//
// Uploads are buffered in memory (multer `memoryStorage()`) so they can be
// handed to Cloudinary as a stream, so every limit here is also a memory
// ceiling: worst case is `limit x concurrent uploads` held by the process.
// That is the reason the numbers are this small rather than "whatever the
// storage provider accepts".
export const MEDIA_SIZE_LIMITS: Record<MediaType, number> = {
  [MediaType.IMAGE]: 5 * 1024 * 1024,
  [MediaType.DOCUMENT]: 15 * 1024 * 1024,
  [MediaType.VIDEO]: 15 * 1024 * 1024,
};

// The multer interceptor cannot vary its limit by MIME type — it runs before
// this service has decided what the file actually is — so it rejects anything
// above the largest category and `assertWithinSizeLimit` applies the per-type
// rule afterwards. Keeping one scalar also means the transport guard and the
// business rule can never drift apart.
export const MAX_MEDIA_UPLOAD_BYTES = Math.max(
  ...Object.values(MEDIA_SIZE_LIMITS),
);

// ---------------------------------------------------------------------------
// Allowed types
// ---------------------------------------------------------------------------

export const MIME_TO_MEDIA_TYPE: Record<string, MediaType> = {
  'image/jpeg': MediaType.IMAGE,
  'image/png': MediaType.IMAGE,
  'image/webp': MediaType.IMAGE,
  'image/gif': MediaType.IMAGE,
  'image/svg+xml': MediaType.IMAGE,
  'application/pdf': MediaType.DOCUMENT,
  'application/msword': MediaType.DOCUMENT,
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document':
    MediaType.DOCUMENT,
  'video/mp4': MediaType.VIDEO,
  'video/webm': MediaType.VIDEO,
  'video/quicktime': MediaType.VIDEO,
};

export const ALLOWED_MEDIA_MIME_TYPES = new Set(
  Object.keys(MIME_TO_MEDIA_TYPE),
);

// Every image MIME this app accepts, derived from the single table above rather
// than repeated, so a format added once is valid everywhere.
export const IMAGE_MIME_TYPES = new Set(
  Object.entries(MIME_TO_MEDIA_TYPE)
    .filter(([, type]) => type === MediaType.IMAGE)
    .map(([mime]) => mime),
);

// A profile picture is a small square on a header, not a content asset, so it
// gets its own tighter ceiling. Larger uploads are refused before their bytes
// are buffered rather than after.
export const AVATAR_MAX_BYTES = 2 * 1024 * 1024;

// Only consulted for MediaType.DOCUMENT (Cloudinary resource_type: 'raw').
// image/video resource types have Cloudinary inspect the bytes and append
// the real extension to the delivery URL automatically; 'raw' assets are
// opaque blobs with no such detection, so without an explicit format at
// upload time the delivery URL ends up extension-less and Cloudinary has
// no reliable extension to derive Content-Type from — see media.service.ts.
export const DOCUMENT_MIME_TO_EXTENSION: Record<string, string> = {
  'application/pdf': 'pdf',
  'application/msword': 'doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document':
    'docx',
};

// Covers every allowed upload MIME type, not just documents — used by the
// download endpoint to pick a filename extension and Content-Type for
// pre-existing rows that predate the `mimeType` column (see media.service.ts
// streamById's fallback chain). Kept as the inverse of MIME_TO_MEDIA_TYPE's
// key set rather than merged into DOCUMENT_MIME_TO_EXTENSION, since that one
// has a narrower, load-bearing purpose (upload-time Cloudinary `format`).
export const MIME_TO_EXTENSION: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/svg+xml': 'svg',
  ...DOCUMENT_MIME_TO_EXTENSION,
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'video/quicktime': 'mov',
};

export const EXTENSION_TO_MIME: Record<string, string> = Object.fromEntries(
  Object.entries(MIME_TO_EXTENSION).map(([mime, ext]) => [ext, mime]),
);

// ---------------------------------------------------------------------------
// Storage layout
// ---------------------------------------------------------------------------

// Everything this app uploads lives under one namespace so a stray asset in
// the cloud dashboard is recognisable, and so `folder` never has to be
// repeated at each call site.
export const CLOUDINARY_ROOT_FOLDER = 'tcm-foundation';

// Where each category lands inside that root. Avatars are separate because
// they are personal data served through a different authorization path, and
// because bulk operations against the media library must never touch them.
export const CLOUDINARY_SUBFOLDERS: Record<MediaType, string> = {
  [MediaType.IMAGE]: 'media/images',
  [MediaType.DOCUMENT]: 'media/documents',
  [MediaType.VIDEO]: 'media/videos',
};
export const CLOUDINARY_AVATAR_FOLDER = 'avatars';

// Signed delivery URLs for SIGNED rows. Short on purpose: the URL is handed
// to the browser only in the moment it is used, and the app's own streaming
// route mints a fresh one per request, so nothing long-lived can leak.
export const MEDIA_SIGNATURE_TTL_SECONDS = 5 * 60;
