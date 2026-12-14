/* eslint-disable @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access */
import { BadRequestException } from '@nestjs/common';
import { DownloadsService } from './downloads.service';

describe('DownloadsService', () => {
  const fileId = 'cm1document000000000000001';
  const bannerId = 'cm1image00000000000000002';
  const download = {
    id: 'cm1download000000000000003',
    slug: 'cv-review-checklist',
    title: 'CV Review Checklist',
    description: 'A worksheet.',
    fileId,
    bannerImageId: null as string | null,
    file: null,
    bannerImage: null,
    isPublished: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  let prisma: any;
  let audit: { record: jest.Mock };
  let service: DownloadsService;

  beforeEach(() => {
    prisma = {
      download: {
        findMany: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
        count: jest.fn(),
      },
      media: { findUnique: jest.fn() },
    };
    audit = { record: jest.fn().mockResolvedValue(undefined) };
    service = new DownloadsService(prisma, audit as any);
  });

  it('stores an image banner on create and records it in the audit snapshot', async () => {
    prisma.media.findUnique
      .mockResolvedValueOnce({ id: fileId, type: 'DOCUMENT' })
      .mockResolvedValueOnce({ id: bannerId, type: 'IMAGE' });
    prisma.download.create.mockResolvedValue({
      ...download,
      bannerImageId: bannerId,
    });

    await expect(
      service.create(
        {
          slug: download.slug,
          title: download.title,
          fileId,
          bannerImageId: bannerId,
        },
        'actor-1',
        '127.0.0.1',
      ),
    ).resolves.toEqual({ ...download, bannerImageId: bannerId });

    expect(prisma.download.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ bannerImageId: bannerId }),
      }),
    );
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'CONTENT_CREATED',
        entityType: 'Download',
        after: expect.objectContaining({ bannerImageId: bannerId }),
      }),
    );
  });

  it('rejects a non-image banner before writing', async () => {
    prisma.media.findUnique
      .mockResolvedValueOnce({ id: fileId, type: 'DOCUMENT' })
      .mockResolvedValueOnce({ id: bannerId, type: 'DOCUMENT' });

    await expect(
      service.create(
        {
          slug: download.slug,
          title: download.title,
          fileId,
          bannerImageId: bannerId,
        },
        'actor-1',
      ),
    ).rejects.toThrow(BadRequestException);
    expect(prisma.download.create).not.toHaveBeenCalled();
  });

  it('clears the banner on update when bannerImageId is null', async () => {
    prisma.download.findUnique.mockResolvedValue({
      ...download,
      bannerImageId: bannerId,
    });
    prisma.download.update.mockResolvedValue({
      ...download,
      bannerImageId: null,
    });

    await service.update(
      download.id,
      { bannerImageId: null },
      'actor-1',
      '127.0.0.1',
    );

    expect(prisma.download.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ bannerImageId: null }),
      }),
    );
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'CONTENT_UPDATED',
        before: expect.objectContaining({ bannerImageId: bannerId }),
        after: expect.objectContaining({ bannerImageId: null }),
      }),
    );
  });

  it('rejects a document as a banner on update', async () => {
    prisma.download.findUnique.mockResolvedValue(download);
    prisma.media.findUnique.mockResolvedValue({
      id: bannerId,
      type: 'DOCUMENT',
    });

    await expect(
      service.update(download.id, { bannerImageId: bannerId }, 'actor-1'),
    ).rejects.toThrow(BadRequestException);
    expect(prisma.download.update).not.toHaveBeenCalled();
  });

  it('public listing selects the banner image but keeps the document file address private', async () => {
    prisma.download.findMany.mockResolvedValue([]);

    await service.list();

    const select = prisma.download.findMany.mock.calls[0][0].select;
    expect(select.bannerImage.select).toEqual(
      expect.objectContaining({ secureUrl: true, altText: true }),
    );
    expect(select.file.select).not.toHaveProperty('secureUrl');
    expect(select.file.select).not.toHaveProperty('cloudinaryPublicId');
  });
});
