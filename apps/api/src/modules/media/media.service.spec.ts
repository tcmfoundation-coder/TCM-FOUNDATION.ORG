/* eslint-disable @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access */
import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { v2 as cloudinary } from 'cloudinary';
import { MediaType, MediaVisibility } from '@prisma/client';
import { MediaService } from './media.service';

jest.mock('cloudinary', () => ({
  v2: {
    uploader: {
      upload_stream: jest.fn(),
      destroy: jest.fn(),
    },
    utils: {
      private_download_url: jest.fn(() => 'https://signed.example/report.pdf'),
    },
    config: jest.fn(() => ({
      cloud_name: 'tcm',
      api_key: 'key',
      api_secret: 'secret',
    })),
  },
}));

// Real leading bytes. The service no longer believes a declared MIME type, so
// every fixture has to be something the signature sniffer recognises.
const PNG_BYTES = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAYAAACNMs+9AAAAFUlEQVR42mP8z8BQz0AEYBxVSF+FAP5FDvcfRYWgAAAAAElFTkSuQmCC',
  'base64',
);
const JPEG_BYTES = Buffer.concat([
  Buffer.from([0xff, 0xd8, 0xff, 0xe0]),
  Buffer.from('JFIF-fake-contents'.repeat(4)),
  Buffer.from([0xff, 0xd9]),
]);
const PDF_BYTES = Buffer.from(
  '%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n',
);
const SAFE_SVG = Buffer.from(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"><rect width="8" height="8"/></svg>',
);
const SCRIPTED_SVG = Buffer.from(
  '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>',
);

function mockUploadStream(
  outcome:
    | {
        result: Partial<Record<string, unknown>> & {
          public_id: string;
          secure_url: string;
        };
      }
    | { error: Error & { http_code?: number } },
) {
  (cloudinary.uploader.upload_stream as jest.Mock).mockImplementation(
    (_options, callback) => ({
      on: () => undefined,
      end: () => {
        if ('error' in outcome) {
          callback(outcome.error, undefined);
        } else {
          callback(undefined, outcome.result);
        }
      },
    }),
  );
}

function fakeFile(
  overrides: Partial<Express.Multer.File> = {},
): Express.Multer.File {
  return {
    fieldname: 'file',
    originalname: 'photo.jpg',
    encoding: '7bit',
    mimetype: 'image/jpeg',
    size: JPEG_BYTES.length,
    buffer: JPEG_BYTES,
    destination: '',
    filename: '',
    path: '',
    stream: undefined as never,
    ...overrides,
  };
}

const IMAGE_ROW = {
  id: 'cm1abcdefghijklmno1234567',
  cloudinaryPublicId: 'tcm-foundation/media/images/ab12cd34',
  secureUrl: 'https://res.cloudinary.com/tcm/image/upload/v1/ab12cd34.jpg',
  type: MediaType.IMAGE,
  mimeType: 'image/jpeg',
  altText: 'A photo',
  filename: 'photo.jpg',
  sizeBytes: 42_000,
  checksum: 'a'.repeat(64),
  visibility: MediaVisibility.PUBLIC,
  width: 800,
  height: 600,
  uploadedById: 'actor-1',
  uploadedBy: { id: 'actor-1', email: 'admin@tcm.test' },
  createdAt: new Date('2026-01-01T00:00:00Z'),
};

const DOCUMENT_ROW = {
  ...IMAGE_ROW,
  id: 'cm2doc',
  cloudinaryPublicId: 'tcm-foundation/media/documents/9f8e7d6c.pdf',
  secureUrl: 'https://res.cloudinary.com/tcm/raw/private/v1/9f8e7d6c.pdf',
  type: MediaType.DOCUMENT,
  mimeType: 'application/pdf',
  filename: 'annual-report.pdf',
  altText: 'Annual report',
  visibility: MediaVisibility.SIGNED,
  width: null,
  height: null,
};

describe('MediaService', () => {
  let prisma: any;
  let audit: { record: jest.Mock };
  let service: MediaService;

  /** Every relation that can hold a media id, defaulting to "unused". */
  function noReferences() {
    prisma.program.count.mockResolvedValue(0);
    prisma.partner.count.mockResolvedValue(0);
    prisma.teamMember.count.mockResolvedValue(0);
    prisma.blogPost.count.mockResolvedValue(0);
    prisma.article.count.mockResolvedValue(0);
    prisma.spotlight.count.mockResolvedValue(0);
    prisma.download.count.mockResolvedValue(0);
    prisma.user.count.mockResolvedValue(0);
  }

  beforeEach(() => {
    jest.clearAllMocks();
    prisma = {
      media: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
        count: jest.fn().mockResolvedValue(0),
      },
      program: { count: jest.fn() },
      partner: { count: jest.fn() },
      teamMember: { count: jest.fn() },
      blogPost: { count: jest.fn() },
      article: { count: jest.fn() },
      spotlight: { count: jest.fn() },
      download: { count: jest.fn() },
      user: { count: jest.fn() },
      $transaction: jest.fn(),
    };
    noReferences();
    audit = { record: jest.fn().mockResolvedValue(undefined) };
    service = new MediaService(prisma, audit as any);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('storage configuration', () => {
    it('refuses an upload with a clear 503 when Cloudinary is unconfigured', async () => {
      (cloudinary.config as jest.Mock).mockReturnValueOnce({});

      await expect(
        service.upload(fakeFile(), 'alt', 'actor-1'),
      ).rejects.toThrow(ServiceUnavailableException);
      expect(cloudinary.uploader.upload_stream).not.toHaveBeenCalled();
    });
  });

  describe('upload', () => {
    it('stores an image as a public image resource and reports its metadata', async () => {
      mockUploadStream({
        result: {
          public_id: IMAGE_ROW.cloudinaryPublicId,
          secure_url: IMAGE_ROW.secureUrl,
          bytes: 42_000,
          width: 800,
          height: 600,
        },
      });
      prisma.media.create.mockResolvedValue(IMAGE_ROW);

      const result = await service.upload(
        fakeFile({ originalname: 'photo.jpg', buffer: JPEG_BYTES }),
        IMAGE_ROW.altText,
        'actor-1',
        '127.0.0.1',
      );

      expect(cloudinary.uploader.upload_stream).toHaveBeenCalledWith(
        expect.objectContaining({
          resource_type: 'image',
          type: 'upload',
          overwrite: true,
          public_id: expect.stringContaining('tcm-foundation/media/images/'),
        }),
        expect.any(Function),
      );
      // No format for image resources: Cloudinary inspects the bytes itself.
      expect(
        (cloudinary.uploader.upload_stream as jest.Mock).mock.calls[0][0],
      ).not.toHaveProperty('format');
      expect(prisma.media.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            type: MediaType.IMAGE,
            mimeType: 'image/jpeg',
            altText: IMAGE_ROW.altText,
            filename: 'photo.jpg',
            sizeBytes: 42_000,
            visibility: MediaVisibility.PUBLIC,
            uploadedById: 'actor-1',
          }),
        }),
      );
      expect(result.secureUrl).toBe(IMAGE_ROW.secureUrl);
      expect(result.duplicate).toBeNull();
      expect(audit.record).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'MEDIA_UPLOADED',
          entityId: IMAGE_ROW.id,
        }),
      );
    });

    it('stores a document privately and withholds its storage address', async () => {
      mockUploadStream({
        result: {
          public_id: DOCUMENT_ROW.cloudinaryPublicId,
          secure_url: DOCUMENT_ROW.secureUrl,
          bytes: PDF_BYTES.length,
        },
      });
      prisma.media.create.mockResolvedValue(DOCUMENT_ROW);

      const result = await service.upload(
        fakeFile({
          originalname: 'annual report.pdf',
          mimetype: 'application/pdf',
          buffer: PDF_BYTES,
        }),
        'Annual report',
        'actor-1',
      );

      // The bug this fixes: raw assets at delivery type `upload` are refused by
      // this account, so nothing here may default to that combination again.
      expect(cloudinary.uploader.upload_stream).toHaveBeenCalledWith(
        expect.objectContaining({
          resource_type: 'raw',
          type: 'private',
          format: 'pdf',
          overwrite: true,
        }),
        expect.any(Function),
      );
      expect(prisma.media.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ visibility: MediaVisibility.SIGNED }),
        }),
      );
      expect(result.secureUrl).toBeNull();
    });

    it("keeps the uploader's own filename, path-free and bounded", async () => {
      mockUploadStream({
        result: {
          public_id: 'x',
          secure_url: 'https://res.cloudinary.com/tcm/raw/private/v1/x.pdf',
          bytes: 10,
        },
      });
      prisma.media.create.mockResolvedValue(DOCUMENT_ROW);

      await service.upload(
        fakeFile({
          originalname: 'C:\\Users\\someone\\Downloads\\Q4 report.pdf',
          mimetype: 'application/pdf',
          buffer: PDF_BYTES,
        }),
        'alt',
        'actor-1',
      );

      expect(prisma.media.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ filename: 'Q4 report.pdf' }),
        }),
      );
    });

    it('rejects a file whose bytes contradict the type the browser claimed, before touching storage', async () => {
      await expect(
        service.upload(
          fakeFile({
            originalname: 'invoice.png',
            mimetype: 'image/png',
            buffer: JPEG_BYTES,
          }),
          'alt',
          'actor-1',
        ),
      ).rejects.toThrow(BadRequestException);

      expect(cloudinary.uploader.upload_stream).not.toHaveBeenCalled();
      expect(prisma.media.create).not.toHaveBeenCalled();
    });

    it('rejects content it cannot identify at all', async () => {
      await expect(
        service.upload(
          fakeFile({
            originalname: 'payload',
            mimetype: 'application/octet-stream',
            buffer: Buffer.from('whatever'),
          }),
          'alt',
          'actor-1',
        ),
      ).rejects.toThrow(BadRequestException);
      expect(cloudinary.uploader.upload_stream).not.toHaveBeenCalled();
    });

    it('rejects a zip that is not a Word document even when declared as .docx', async () => {
      await expect(
        service.upload(
          fakeFile({
            originalname: 'macro.docx',
            mimetype:
              'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            buffer: Buffer.concat([
              Buffer.from([0x50, 0x4b, 0x03, 0x04]),
              Buffer.from('xl/workbook.xml'),
              Buffer.alloc(16, 2),
            ]),
          }),
          'alt',
          'actor-1',
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('applies the image size limit rather than the transport ceiling', async () => {
      const oversized = Buffer.concat([
        PNG_BYTES,
        Buffer.alloc(5 * 1024 * 1024, 7),
      ]);

      await expect(
        service.upload(
          fakeFile({
            mimetype: 'image/png',
            buffer: oversized,
            size: oversized.length,
          }),
          'alt',
          'actor-1',
        ),
      ).rejects.toThrow(/too large/);
      expect(cloudinary.uploader.upload_stream).not.toHaveBeenCalled();
    });

    it('accepts plain vector art but refuses an SVG carrying a script', async () => {
      mockUploadStream({
        result: {
          public_id: 'x',
          secure_url: 'https://res.cloudinary.com/tcm/image/upload/v1/x.svg',
          bytes: 10,
        },
      });
      prisma.media.create.mockResolvedValue({
        ...IMAGE_ROW,
        mimeType: 'image/svg+xml',
      });

      await expect(
        service.upload(
          fakeFile({
            originalname: 'mark.svg',
            mimetype: 'image/svg+xml',
            buffer: SAFE_SVG,
          }),
          'alt',
          'actor-1',
        ),
      ).resolves.toMatchObject({ id: IMAGE_ROW.id });

      await expect(
        service.upload(
          fakeFile({
            originalname: 'evil.svg',
            mimetype: 'image/svg+xml',
            buffer: SCRIPTED_SVG,
          }),
          'alt',
          'actor-1',
        ),
      ).rejects.toThrow(/script elements/);
    });

    it('destroys the stored asset when the database write fails, leaving no orphan', async () => {
      mockUploadStream({
        result: {
          public_id: 'tcm-foundation/media/documents/zz.pdf',
          secure_url: 'https://x/y.pdf',
          bytes: 5,
        },
      });
      prisma.media.create.mockRejectedValue(new Error('connection lost'));
      (cloudinary.uploader.destroy as jest.Mock).mockResolvedValue({
        result: 'ok',
      });

      await expect(
        service.upload(
          fakeFile({ mimetype: 'application/pdf', buffer: PDF_BYTES }),
          'alt',
          'actor-1',
        ),
      ).rejects.toThrow(BadGatewayException);

      expect(cloudinary.uploader.destroy).toHaveBeenCalledWith(
        'tcm-foundation/media/documents/zz.pdf',
        { resource_type: 'raw', type: 'private' },
      );
      expect(audit.record).not.toHaveBeenCalled();
    });

    it('reports an identical file already in the library without blocking the upload', async () => {
      mockUploadStream({
        result: {
          public_id: 'x',
          secure_url: 'https://res.cloudinary.com/tcm/image/upload/v1/x.jpg',
          bytes: 5,
        },
      });
      prisma.media.create.mockResolvedValue(IMAGE_ROW);
      prisma.media.findFirst.mockResolvedValue({
        id: 'older',
        filename: 'photo.jpg',
        altText: 'A photo',
        createdAt: new Date('2025-01-01T00:00:00Z'),
      });

      const result = await service.upload(fakeFile(), 'alt', 'actor-1');

      expect(result.duplicate).toMatchObject({ id: 'older' });
    });

    it('maps a storage outage to a message that says nothing was saved', async () => {
      mockUploadStream({
        error: Object.assign(new Error('Service Unavailable'), {
          http_code: 503,
        }),
      });

      await expect(
        service.upload(fakeFile(), 'alt', 'actor-1'),
      ).rejects.toThrow(BadGatewayException);
      expect(prisma.media.create).not.toHaveBeenCalled();
    });
  });

  describe('replaceFile', () => {
    it('overwrites the same storage address so no orphan and no broken reference is possible', async () => {
      prisma.media.findUnique.mockResolvedValue(DOCUMENT_ROW);
      mockUploadStream({
        result: {
          public_id: DOCUMENT_ROW.cloudinaryPublicId,
          secure_url:
            'https://res.cloudinary.com/tcm/raw/private/v2/9f8e7d6c.pdf',
          bytes: 999,
        },
      });
      prisma.media.update.mockResolvedValue({
        ...DOCUMENT_ROW,
        sizeBytes: 999,
      });

      const result = await service.replaceFile(
        DOCUMENT_ROW.id,
        fakeFile({
          originalname: 'v2.pdf',
          mimetype: 'application/pdf',
          buffer: PDF_BYTES,
        }),
        'actor-1',
      );

      expect(cloudinary.uploader.upload_stream).toHaveBeenCalledWith(
        expect.objectContaining({
          // The stored id carries the format Cloudinary appended; feeding it back
          // unchanged would ask for a file named ".pdf.pdf".
          public_id: 'tcm-foundation/media/documents/9f8e7d6c',
          resource_type: 'raw',
          type: 'private',
          format: 'pdf',
          overwrite: true,
        }),
        expect.any(Function),
      );
      expect(prisma.media.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: DOCUMENT_ROW.id },
          data: expect.objectContaining({ sizeBytes: 999, filename: 'v2.pdf' }),
        }),
      );
      expect(cloudinary.uploader.destroy).not.toHaveBeenCalled();
      expect(result.secureUrl).toBeNull();
      expect(audit.record).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'CONTENT_UPDATED',
          after: expect.objectContaining({ change: 'file-replaced' }),
        }),
      );
    });

    it('refuses a replacement of a different category and stores nothing', async () => {
      prisma.media.findUnique.mockResolvedValue(DOCUMENT_ROW);

      await expect(
        service.replaceFile(
          DOCUMENT_ROW.id,
          fakeFile({ originalname: 'cover.jpg', buffer: JPEG_BYTES }),
          'actor-1',
        ),
      ).rejects.toThrow(/same kind of file/);
      expect(cloudinary.uploader.upload_stream).not.toHaveBeenCalled();
    });

    it('will not let a profile picture be replaced through the media library', async () => {
      prisma.media.findUnique.mockResolvedValue({
        ...IMAGE_ROW,
        cloudinaryPublicId: 'tcm-foundation/avatars/aa11bb22.jpg',
        visibility: MediaVisibility.SIGNED,
      });

      await expect(
        service.replaceFile(IMAGE_ROW.id, fakeFile(), 'actor-1'),
      ).rejects.toThrow(NotFoundException);
      expect(cloudinary.uploader.upload_stream).not.toHaveBeenCalled();
    });
  });

  describe('remove', () => {
    it('refuses while content still points at the file and deletes nothing', async () => {
      prisma.media.findUnique.mockResolvedValue(IMAGE_ROW);
      prisma.blogPost.count.mockResolvedValue(2);

      // The counts and the labels have to read as one sentence: "2 blog post
      // covers", not "2 a blog post cover".
      await expect(service.remove(IMAGE_ROW.id, 'actor-1')).rejects.toThrow(
        /still used by 2 blog post covers/,
      );
      await expect(service.remove(IMAGE_ROW.id, 'actor-1')).rejects.toThrow(
        ConflictException,
      );
      expect(prisma.media.delete).not.toHaveBeenCalled();
      expect(cloudinary.uploader.destroy).not.toHaveBeenCalled();
    });

    it('says "1 program gallery" without pluralising a single reference', async () => {
      prisma.media.findUnique.mockResolvedValue(IMAGE_ROW);
      prisma.program.count.mockImplementation(({ where }: any) =>
        Promise.resolve(where.heroImageId ? 1 : 0),
      );

      await expect(service.remove(IMAGE_ROW.id, 'actor-1')).rejects.toThrow(
        /still used by 1 program hero image\./,
      );
    });

    it('deletes the record before the bytes and names the resource type when destroying', async () => {
      prisma.media.findUnique.mockResolvedValue(DOCUMENT_ROW);
      prisma.media.delete.mockResolvedValue(DOCUMENT_ROW);
      (cloudinary.uploader.destroy as jest.Mock).mockResolvedValue({
        result: 'ok',
      });
      const order: string[] = [];
      prisma.media.delete.mockImplementation(() => {
        order.push('db');
        return Promise.resolve(DOCUMENT_ROW);
      });
      (cloudinary.uploader.destroy as jest.Mock).mockImplementation(() => {
        order.push('storage');
        return Promise.resolve({ result: 'ok' });
      });

      const result = await service.remove(
        DOCUMENT_ROW.id,
        'actor-1',
        '127.0.0.1',
      );

      expect(order).toEqual(['db', 'storage']);
      // An untyped destroy reports "ok" while leaving a raw asset in place, so
      // both parts of the address have to be explicit.
      expect(cloudinary.uploader.destroy).toHaveBeenCalledWith(
        DOCUMENT_ROW.cloudinaryPublicId,
        { resource_type: 'raw', type: 'private' },
      );
      expect(result).toEqual({
        mediaId: DOCUMENT_ROW.id,
        storageRemoved: true,
      });
      expect(audit.record).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'MEDIA_DELETED',
          after: { storageRemoved: true },
        }),
      );
    });

    it('releases a superseded profile picture at the raw/private address it was stored at', async () => {
      const avatarRow = {
        ...DOCUMENT_ROW,
        id: 'cm3avatar',
        type: MediaType.IMAGE,
        cloudinaryPublicId: 'tcm-foundation/avatars/me-1.png',
        secureUrl: 'https://res.cloudinary.com/tcm/raw/private/v1/me-1.png',
        mimeType: 'image/png',
        visibility: MediaVisibility.SIGNED,
      };
      prisma.media.findUnique.mockResolvedValue(avatarRow);
      prisma.media.delete.mockResolvedValue(avatarRow);
      (cloudinary.uploader.destroy as jest.Mock).mockResolvedValue({
        result: 'ok',
      });

      const result = await service.releaseAvatar(avatarRow.id, 'actor-1');

      // The library delete refuses these rows on purpose, so the owner path needs
      // its own entry point; without it every replaced picture leaked.
      expect(result).toEqual({ mediaId: avatarRow.id, storageRemoved: true });
      expect(cloudinary.uploader.destroy).toHaveBeenCalledWith(
        avatarRow.cloudinaryPublicId,
        { resource_type: 'raw', type: 'private' },
      );
    });

    it('will not let the profile-picture release reach a content asset', async () => {
      prisma.media.findUnique.mockResolvedValue(IMAGE_ROW);

      await expect(
        service.releaseAvatar(IMAGE_ROW.id, 'actor-1'),
      ).rejects.toThrow(NotFoundException);
      expect(prisma.media.delete).not.toHaveBeenCalled();
    });

    it('destroys a pre-fix document row at the storage form its bytes used', async () => {
      // Rows written before documents were stored privately are recorded PUBLIC by
      // the column default but live at raw/upload. Asking the image endpoint to
      // delete one reports "ok" while leaving the document in place.
      const legacy = { ...DOCUMENT_ROW, visibility: MediaVisibility.PUBLIC };
      prisma.media.findUnique.mockResolvedValue(legacy);
      prisma.media.delete.mockResolvedValue(legacy);
      (cloudinary.uploader.destroy as jest.Mock).mockResolvedValue({
        result: 'ok',
      });

      await service.remove(legacy.id, 'actor-1');

      expect(cloudinary.uploader.destroy).toHaveBeenCalledWith(
        legacy.cloudinaryPublicId,
        { resource_type: 'raw', type: 'upload' },
      );
    });

    it('reports cleanup failure instead of claiming the file is gone', async () => {
      prisma.media.findUnique.mockResolvedValue(DOCUMENT_ROW);
      prisma.media.delete.mockResolvedValue(DOCUMENT_ROW);
      (cloudinary.uploader.destroy as jest.Mock).mockResolvedValue({
        result: 'not found',
      });

      const result = await service.remove(DOCUMENT_ROW.id, 'actor-1');

      expect(result.storageRemoved).toBe(false);
    });

    it('turns a foreign key that appeared mid-delete into a conflict, not a 500', async () => {
      prisma.media.findUnique.mockResolvedValue(IMAGE_ROW);
      prisma.media.delete.mockRejectedValue(
        Object.assign(new Error('foreign key violation'), { code: 'P2003' }),
      );

      await expect(service.remove(IMAGE_ROW.id, 'actor-1')).rejects.toThrow(
        ConflictException,
      );
      expect(cloudinary.uploader.destroy).not.toHaveBeenCalled();
    });
  });

  describe('streamById', () => {
    let fetchSpy: jest.SpiedFunction<typeof fetch>;

    beforeEach(() => {
      fetchSpy = jest.spyOn(global, 'fetch');
    });

    function streamRow(overrides: Record<string, unknown> = {}) {
      prisma.media.findUnique.mockResolvedValue({
        cloudinaryPublicId: 'tcm-foundation/media/documents/9f8e7d6c.pdf',
        secureUrl: 'https://res.cloudinary.com/tcm/raw/private/v1/9f8e7d6c.pdf',
        mimeType: 'application/pdf',
        filename: 'annual-report.pdf',
        sizeBytes: 404,
        type: MediaType.DOCUMENT,
        visibility: MediaVisibility.SIGNED,
        ...overrides,
      });
    }

    it('signs a fresh address for a private file instead of using the stored one', async () => {
      streamRow();
      fetchSpy.mockResolvedValue(new Response(PDF_BYTES, { status: 200 }));

      await service.streamById('doc-1');

      expect(cloudinary.utils.private_download_url).toHaveBeenCalledWith(
        'tcm-foundation/media/documents/9f8e7d6c.pdf',
        'pdf',
        expect.objectContaining({
          resource_type: 'raw',
          expires_at: expect.any(Number),
        }),
      );
      expect(fetchSpy).toHaveBeenCalledWith(
        'https://signed.example/report.pdf',
        expect.objectContaining({ signal: expect.any(AbortSignal) }),
      );
    });

    it('serves a public image straight from its stored URL', async () => {
      streamRow({
        cloudinaryPublicId: IMAGE_ROW.cloudinaryPublicId,
        secureUrl: IMAGE_ROW.secureUrl,
        mimeType: 'image/jpeg',
        filename: 'photo.jpg',
        type: MediaType.IMAGE,
        visibility: MediaVisibility.PUBLIC,
      });
      fetchSpy.mockResolvedValue(new Response(JPEG_BYTES, { status: 200 }));

      await service.streamById('img-1');

      expect(cloudinary.utils.private_download_url).not.toHaveBeenCalled();
      expect(fetchSpy).toHaveBeenCalledWith(
        IMAGE_ROW.secureUrl,
        expect.objectContaining({ signal: expect.any(AbortSignal) }),
      );
    });

    it('streams the upstream bytes through without buffering the whole file', async () => {
      streamRow();
      fetchSpy.mockResolvedValue(
        new Response(PDF_BYTES, {
          status: 200,
          headers: { 'content-length': String(PDF_BYTES.length) },
        }),
      );

      const result = await service.streamById('doc-1');

      expect(result.contentType).toBe('application/pdf');
      expect(result.contentLength).toBe(PDF_BYTES.length);
      expect(result.extension).toBe('pdf');
      expect(result.filename).toBe('annual-report.pdf');
      const chunks: Buffer[] = [];
      for await (const chunk of result.stream) chunks.push(chunk as Buffer);
      expect(Buffer.concat(chunks).toString()).toBe(PDF_BYTES.toString());
    });

    it('falls back to the public id extension when mimeType is null (pre-migration rows)', async () => {
      streamRow({
        mimeType: null,
        cloudinaryPublicId: 'tcm-foundation/media/documents/old.png',
      });
      fetchSpy.mockResolvedValue(new Response('bytes', { status: 200 }));

      const result = await service.streamById('doc-1');

      expect(result.extension).toBe('png');
      expect(result.contentType).toBe('image/png');
    });

    it('reports a storage refusal as a gateway problem, not as a missing file', async () => {
      // The 401 this account returns for unsigned raw delivery used to arrive at
      // the administrator as "File not found in storage", which pointed at the
      // wrong system entirely.
      streamRow();
      fetchSpy.mockResolvedValue(
        new Response(null, {
          status: 401,
          headers: { 'x-cld-error': 'deny or ACL failure' },
        }),
      );

      await expect(service.streamById('doc-1')).rejects.toThrow(
        BadGatewayException,
      );
      expect(fetchSpy).toHaveBeenCalledTimes(1);
    });

    it('reports a genuine 404 from storage as not found', async () => {
      streamRow();
      fetchSpy.mockResolvedValue(new Response(null, { status: 404 }));

      await expect(service.streamById('doc-1')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('surfaces a network failure reaching storage as BadGatewayException', async () => {
      streamRow();
      fetchSpy.mockRejectedValue(new Error('network down'));

      await expect(service.streamById('doc-1')).rejects.toThrow(
        BadGatewayException,
      );
    });

    it('throws not found for an absent row without calling fetch', async () => {
      prisma.media.findUnique.mockResolvedValue(null);

      await expect(service.streamById('missing')).rejects.toThrow(
        NotFoundException,
      );
      expect(fetchSpy).not.toHaveBeenCalled();
    });

    it('will not serve a profile picture through the media library route', async () => {
      streamRow({
        cloudinaryPublicId: 'tcm-foundation/avatars/aa11bb22.jpg',
        type: MediaType.IMAGE,
        mimeType: 'image/jpeg',
      });

      await expect(service.streamById('avatar-1')).rejects.toThrow(
        NotFoundException,
      );
      expect(fetchSpy).not.toHaveBeenCalled();
    });

    it('serves a profile picture only when asked for by the avatar route', async () => {
      streamRow({
        cloudinaryPublicId: 'tcm-foundation/avatars/aa11bb22.jpg',
        type: MediaType.IMAGE,
        mimeType: 'image/jpeg',
        filename: 'me.jpg',
      });
      fetchSpy.mockResolvedValue(new Response(JPEG_BYTES, { status: 200 }));

      const result = await service.streamAvatarById('avatar-1');

      expect(result.contentType).toBe('image/jpeg');
      expect(cloudinary.utils.private_download_url).toHaveBeenCalledWith(
        'tcm-foundation/avatars/aa11bb22.jpg',
        'jpg',
        expect.objectContaining({ resource_type: 'raw' }),
      );
    });
  });

  describe('list and getById', () => {
    it('excludes profile pictures from the library while keeping the type filter', async () => {
      prisma.$transaction.mockResolvedValue([[IMAGE_ROW], 1]);

      await service.list(0, 25, MediaType.IMAGE);

      expect(prisma.media.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            type: MediaType.IMAGE,
            cloudinaryPublicId: {
              not: { startsWith: 'tcm-foundation/avatars/' },
            },
          },
        }),
      );
    });

    it('returns items whose private addresses are withheld', async () => {
      prisma.$transaction.mockResolvedValue([[DOCUMENT_ROW], 1]);

      const result = await service.list(0, 25);

      expect(result.items[0].secureUrl).toBeNull();
      expect(result.items[0]).toMatchObject({
        filename: 'annual-report.pdf',
        sizeBytes: 42_000,
        visibility: MediaVisibility.SIGNED,
      });
    });

    it('does not expose a profile picture record by id', async () => {
      prisma.media.findUnique.mockResolvedValue({
        ...IMAGE_ROW,
        cloudinaryPublicId: 'tcm-foundation/avatars/aa11bb22.jpg',
        visibility: MediaVisibility.SIGNED,
      });

      await expect(service.getById('avatar-1')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('findReferences', () => {
    it('names every kind of content still using the file, with counts', async () => {
      // Both program hero images and program galleries query the same model, so
      // the mock answers from the predicate it was handed — which is also the
      // point of the test: the gallery lookup must be `galleryMedia: { some }`,
      // not the hero-image column.
      prisma.program.count.mockImplementation(({ where }: any) =>
        Promise.resolve(where.heroImageId ? 1 : where.galleryMedia ? 2 : 0),
      );
      prisma.partner.count.mockResolvedValue(3);

      const references = await service.findReferences('media-1');

      expect(references).toEqual([
        { label: 'program hero image', count: 1 },
        { label: 'program gallery', count: 2 },
        { label: 'partner logo', count: 3 },
      ]);
      expect(prisma.blogPost.count).toHaveBeenCalledWith({
        where: { coverImageId: 'media-1' },
      });
      expect(prisma.download.count).toHaveBeenCalledWith({
        where: { fileId: 'media-1' },
      });
      expect(prisma.user.count).toHaveBeenCalledWith({
        where: { avatarMediaId: 'media-1' },
      });
    });
  });
});
