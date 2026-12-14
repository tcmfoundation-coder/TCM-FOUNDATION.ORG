import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { MediaType, Prisma } from '@prisma/client';
import { PrismaService } from '../../../prisma/prisma.service';
import { AuditLogService } from '../../audit/audit-log.service';
import { CreateDownloadDto } from './dto/create-download.dto';
import { UpdateDownloadDto } from './dto/update-download.dto';

const PUBLIC_SELECT = {
  id: true,
  slug: true,
  title: true,
  description: true,
  // Deliberately no cloudinaryPublicId and no secureUrl. This select backs the
  // unauthenticated public listing, and a storage address in it is the one
  // thing that must never be published: the file is reached through
  // `GET /downloads/:slug/file`, which authorizes the download and then streams
  // the bytes. What the page needs is the name and size to show, which is all
  // of the below.
  file: {
    select: {
      id: true,
      filename: true,
      altText: true,
      mimeType: true,
      sizeBytes: true,
    },
  },
  // Images are public assets (same select shape as blog/article/spotlight
  // covers); unlike the document file, the browser loads this directly.
  bannerImage: {
    select: {
      id: true,
      type: true,
      secureUrl: true,
      altText: true,
      width: true,
      height: true,
    },
  },
} as const;

const ADMIN_SELECT = {
  ...PUBLIC_SELECT,
  fileId: true,
  bannerImageId: true,
  isPublished: true,
  createdAt: true,
  updatedAt: true,
} as const;

@Injectable()
export class DownloadsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditLogService,
  ) {}

  list(take?: number) {
    return this.prisma.download.findMany({
      where: { isPublished: true },
      select: PUBLIC_SELECT,
      orderBy: { createdAt: 'desc' },
      take,
    });
  }

  async getBySlug(slug: string) {
    const download = await this.prisma.download.findFirst({
      where: { slug, isPublished: true },
      select: PUBLIC_SELECT,
    });
    if (!download) throw new NotFoundException('Download not found');
    return download;
  }

  async listAdmin(skip: number, take: number) {
    const [items, total] = await this.prisma.$transaction([
      this.prisma.download.findMany({
        select: ADMIN_SELECT,
        orderBy: { createdAt: 'desc' },
        skip,
        take,
      }),
      this.prisma.download.count(),
    ]);
    return { items, total, skip, take };
  }

  async getById(id: string) {
    const download = await this.prisma.download.findUnique({
      where: { id },
      select: ADMIN_SELECT,
    });
    if (!download) throw new NotFoundException('Download not found');
    return download;
  }

  async create(dto: CreateDownloadDto, actorId: string, ipAddress?: string) {
    await this.assertMediaReference(dto.fileId);
    if (dto.bannerImageId) {
      await this.assertBannerImageReference(dto.bannerImageId);
    }
    try {
      const download = await this.prisma.download.create({
        data: {
          slug: dto.slug,
          title: dto.title,
          description: dto.description,
          fileId: dto.fileId,
          bannerImageId: dto.bannerImageId ?? null,
        },
        select: ADMIN_SELECT,
      });
      await this.audit.record({
        action: 'CONTENT_CREATED',
        entityType: 'Download',
        entityId: download.id,
        actorId,
        after: this.auditSnapshot(download),
        ipAddress,
      });
      return download;
    } catch (error) {
      this.rethrowKnownPrismaError(error);
    }
  }

  async update(
    id: string,
    dto: UpdateDownloadDto,
    actorId: string,
    ipAddress?: string,
  ) {
    const before = await this.getById(id);
    if (dto.fileId) await this.assertMediaReference(dto.fileId);
    if (dto.bannerImageId) {
      await this.assertBannerImageReference(dto.bannerImageId);
    }
    try {
      const download = await this.prisma.download.update({
        where: { id },
        data: dto,
        select: ADMIN_SELECT,
      });
      await this.audit.record({
        action: 'CONTENT_UPDATED',
        entityType: 'Download',
        entityId: id,
        actorId,
        before: this.auditSnapshot(before),
        after: this.auditSnapshot(download),
        ipAddress,
      });
      return download;
    } catch (error) {
      this.rethrowKnownPrismaError(error);
    }
  }

  async setPublished(
    id: string,
    isPublished: boolean,
    actorId: string,
    ipAddress?: string,
  ) {
    const before = await this.getById(id);
    try {
      const download = await this.prisma.download.update({
        where: { id },
        data: { isPublished },
        select: ADMIN_SELECT,
      });
      await this.audit.record({
        action: 'CONTENT_UPDATED',
        entityType: 'Download',
        entityId: id,
        actorId,
        before: this.auditSnapshot(before),
        after: this.auditSnapshot(download),
        ipAddress,
      });
      return download;
    } catch (error) {
      this.rethrowKnownPrismaError(error);
    }
  }

  async remove(id: string, actorId: string, ipAddress?: string) {
    const before = await this.getById(id);
    await this.prisma.download.delete({ where: { id } });
    await this.audit.record({
      action: 'CONTENT_DELETED',
      entityType: 'Download',
      entityId: id,
      actorId,
      before: this.auditSnapshot(before),
      ipAddress,
    });
  }

  /**
   * A download's file must be a document that exists.
   *
   * Checking existence alone let an image id be attached as a "downloadable
   * file", which the download button then presented as a PDF with no extension
   * and no way to explain itself. The category is part of what the reference
   * means, so it is part of what gets checked.
   */
  private async assertMediaReference(fileId: string) {
    const media = await this.prisma.media.findUnique({
      where: { id: fileId },
      select: { id: true, type: true },
    });
    if (!media) {
      throw new BadRequestException(
        'File must reference an existing uploaded media item',
      );
    }
    if (media.type !== MediaType.DOCUMENT) {
      throw new BadRequestException(
        `A download must use a document as its file; the selected item is a ${media.type.toLowerCase()}.`,
      );
    }
  }

  private async assertBannerImageReference(bannerImageId: string) {
    const media = await this.prisma.media.findUnique({
      where: { id: bannerImageId },
      select: { id: true, type: true },
    });
    if (!media) {
      throw new BadRequestException(
        'Banner image must reference an existing uploaded media item',
      );
    }
    if (media.type !== MediaType.IMAGE) {
      throw new BadRequestException(
        `A download banner must be an image; the selected item is a ${media.type.toLowerCase()}.`,
      );
    }
  }

  private auditSnapshot(download: {
    slug: string;
    title: string;
    fileId: string;
    bannerImageId: string | null;
    isPublished: boolean;
  }) {
    return {
      slug: download.slug,
      title: download.title,
      fileId: download.fileId,
      bannerImageId: download.bannerImageId,
      isPublished: download.isPublished,
    };
  }

  private rethrowKnownPrismaError(error: unknown): never {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === 'P2002') {
        throw new ConflictException('Download slug already exists');
      }
      if (error.code === 'P2025') {
        throw new NotFoundException('Download not found');
      }
    }
    throw error;
  }
}
