import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { createHash } from 'crypto';
import { randomUUID } from 'crypto';
import { Readable } from 'stream';
import { v2 as cloudinary, UploadApiResponse } from 'cloudinary';
import { MediaType, MediaVisibility, Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditLogService } from '../audit/audit-log.service';
import { UpdateMediaDto } from './dto/update-media.dto';
import { classifyUpload } from './media-file.util';
import {
  CLOUDINARY_AVATAR_FOLDER,
  CLOUDINARY_ROOT_FOLDER,
  CLOUDINARY_SUBFOLDERS,
  EXTENSION_TO_MIME,
  MEDIA_SIGNATURE_TTL_SECONDS,
  MIME_TO_EXTENSION,
} from './media.constants';

// How long to wait for Cloudinary to start answering a download before giving
// up. Without this, a hung upstream holds an Express response — and the
// administrator's browser tab — open indefinitely.
const UPSTREAM_TIMEOUT_MS = 20_000;

// Every path that reaches Cloudinary goes through one of these two forms, and
// `storedFormOf` derives them back from a row, so a record's delivery method is
// always reconstructible from data the server itself wrote. Never from a
// client-supplied value.
type CloudinaryResourceType = 'image' | 'raw' | 'video';
type CloudinaryDeliveryType = 'upload' | 'private';

interface StoredForm {
  resourceType: CloudinaryResourceType;
  cloudinaryType: CloudinaryDeliveryType;
}

/**
 * Which storage form a row's bytes live in, read back from `type` +
 * `visibility`. This is the inverse of `planFor()` below, and the two must stay
 * in step — a `destroy()` or a signed URL built with the wrong resource type
 * silently does nothing (Cloudinary answers "ok" while leaving the asset in
 * place), which is precisely how orphaned files were produced before.
 */
function storedFormOf(media: {
  type: MediaType;
  visibility: MediaVisibility;
}): StoredForm {
  // `visibility` only says how the bytes are reached; the resource type is a
  // property of what was uploaded. Reading both off `visibility` would send a
  // destroy for a pre-fix document (stored raw, recorded PUBLIC by the column
  // default) to the image endpoint, where Cloudinary answers "ok" and leaves the
  // file behind — the orphan bug again.
  const cloudinaryType: CloudinaryDeliveryType =
    media.visibility === MediaVisibility.PUBLIC ? 'upload' : 'private';
  if (media.type === MediaType.VIDEO) {
    return { resourceType: 'video', cloudinaryType };
  }
  if (media.type === MediaType.IMAGE) {
    // An image at a public address is an `image` resource, which is the only
    // form that renders in an <img>. A profile picture is also type IMAGE but
    // was stored raw/private on purpose, so it takes the other branch.
    return cloudinaryType === 'upload'
      ? { resourceType: 'image', cloudinaryType: 'upload' }
      : { resourceType: 'raw', cloudinaryType: 'private' };
  }
  return { resourceType: 'raw', cloudinaryType };
}

/** Only ever used with the reference labels below, which all pluralise this way. */
function pluralize(label: string, count: number): string {
  if (count === 1) return label;
  return label.endsWith('y') ? `${label.slice(0, -1)}ies` : `${label}s`;
}

interface UploadPlan extends StoredForm {
  visibility: MediaVisibility;
  publicIdPrefix: string;
}

/**
 * Where and how a category of file is stored.
 *
 * Documents and videos cannot use Cloudinary's ordinary public delivery on
 * this account: `raw` assets at delivery type `upload` come back HTTP 401
 * `deny or ACL failure`, which is why every document download failed while
 * images worked. Storing them at delivery type `private` and signing a
 * short-lived address per request is what makes them deliverable, and it also
 * keeps the address out of any response body.
 *
 * Profile pictures are deliberately stored as `raw` rather than `image` even
 * though they are pictures: measured against this account, an image resource
 * stays reachable at its unsigned URL no matter what delivery type it was
 * uploaded with, so an admin's face would sit on a guessable CDN path forever.
 * As a `raw`/`private` asset it is only ever reachable through
 * `GET /users/me/avatar/file`, which requires the session that owns it.
 *
 * `avatar` is not a MediaType — it is the storage choice for one.
 */
function planFor(mediaType: MediaType, avatar = false): UploadPlan {
  if (avatar) {
    return {
      resourceType: 'raw',
      cloudinaryType: 'private',
      visibility: MediaVisibility.SIGNED,
      publicIdPrefix: `${CLOUDINARY_ROOT_FOLDER}/${CLOUDINARY_AVATAR_FOLDER}`,
    };
  }
  const subfolder = `${CLOUDINARY_ROOT_FOLDER}/${CLOUDINARY_SUBFOLDERS[mediaType]}`;
  if (mediaType === MediaType.IMAGE) {
    return {
      resourceType: 'image',
      cloudinaryType: 'upload',
      visibility: MediaVisibility.PUBLIC,
      publicIdPrefix: subfolder,
    };
  }
  return {
    resourceType: mediaType === MediaType.VIDEO ? 'video' : 'raw',
    cloudinaryType: 'private',
    visibility: MediaVisibility.SIGNED,
    publicIdPrefix: subfolder,
  };
}

// Profile pictures live under their own Cloudinary prefix and are absent from
// the media library entirely: they are personal data, not content assets, and
// letting an editor list, download or delete another administrator's photo is
// not a capability anyone asked for.
const AVATAR_PUBLIC_ID_PREFIX = `${CLOUDINARY_ROOT_FOLDER}/${CLOUDINARY_AVATAR_FOLDER}/`;

export interface MediaStream {
  stream: Readable;
  contentType: string;
  contentLength?: number;
  extension?: string;
  /** The name the file arrived with, when a previous upload recorded one. */
  filename?: string;
  /** Present so a row stored before the filename column still gets a usable name. */
  altText: string;
}

export interface MediaReferences {
  label: string;
  count: number;
}

const PUBLIC_SELECT = {
  id: true,
  cloudinaryPublicId: true,
  secureUrl: true,
  type: true,
  mimeType: true,
  altText: true,
  filename: true,
  sizeBytes: true,
  visibility: true,
  width: true,
  height: true,
} as const;

// The User model has no `displayName` field (schema.prisma) — only id/email.
const ADMIN_SELECT = {
  ...PUBLIC_SELECT,
  uploadedById: true,
  uploadedBy: {
    select: {
      id: true,
      email: true,
    },
  },
  createdAt: true,
} as const;

// The shape `select: ADMIN_SELECT` produces. Declaring it once lets the write
// paths below keep their row typed through a `let` instead of degrading to
// `any`, which would silently disable every field check on the way out.
type AdminMediaRow = Prisma.MediaGetPayload<{ select: typeof ADMIN_SELECT }>;

@Injectable()
export class MediaService {
  private readonly logger = new Logger(MediaService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditLogService,
  ) {}

  /**
   * Cloudinary credentials are optional in the environment so the API can boot
   * without them, but every operation here is meaningless without them. Saying
   * so explicitly beats letting the SDK fail with something like
   * "Cannot read properties of undefined".
   */
  private assertStorageConfigured(): void {
    const config = cloudinary.config();
    if (!config.cloud_name || !config.api_key || !config.api_secret) {
      throw new ServiceUnavailableException(
        'Media storage is not configured on this server. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET.',
      );
    }
  }

  async list(skip: number, take: number, type?: MediaType) {
    // Profile pictures are Media rows so their bytes can be replaced and removed
    // with the same machinery as everything else, but they are not content
    // assets and must not pile up in the library an editor browses. They are the
    // only rows under the avatars prefix, which `planFor` is the only writer of.
    const where = {
      cloudinaryPublicId: { not: { startsWith: AVATAR_PUBLIC_ID_PREFIX } },
      ...(type ? { type } : {}),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.media.findMany({
        where,
        select: ADMIN_SELECT,
        orderBy: { createdAt: 'desc' },
        skip,
        take,
      }),
      this.prisma.media.count({ where }),
    ]);
    return { items: items.map(serializeMedia), total, skip, take };
  }

  async getById(id: string) {
    const media = await this.prisma.media.findUnique({
      where: { id },
      select: ADMIN_SELECT,
    });
    if (!media) throw new NotFoundException('Media not found');
    this.assertLibraryRecord(media);
    return serializeMedia(media);
  }

  /**
   * Keeps a profile picture out of every media-library route, answering with the
   * same 404 an absent row gets: an id that exists but must not be reached here
   * should not confirm its existence to the caller. Avatars are only ever served
   * by `GET /users/me/avatar/file`, which knows who is asking.
   */
  private assertLibraryRecord(media: { cloudinaryPublicId: string }) {
    if (media.cloudinaryPublicId.startsWith(AVATAR_PUBLIC_ID_PREFIX)) {
      throw new NotFoundException('Media not found');
    }
  }

  /** The raw row shape, for callers that need the storage fields themselves. */
  async findAdminRecord(id: string) {
    return this.prisma.media.findUnique({
      where: { id },
      select: ADMIN_SELECT,
    });
  }

  /**
   * Stores one uploaded file and the record describing it.
   *
   * Order matters for consistency. The bytes have to land before the row can
   * reference them, so the failure modes are handled in both directions: if
   * storage refuses, nothing is written; if storage accepts but the database
   * write fails, the asset is destroyed again rather than left as an orphan no
   * record can reach.
   */
  async upload(
    file: Express.Multer.File,
    altText: string,
    actorId: string,
    ipAddress?: string,
  ) {
    this.assertStorageConfigured();
    const { mediaType, mimeType } = classifyUpload(file.buffer, file.mimetype);
    const plan = planFor(mediaType);
    const checksum = sha256(file.buffer);

    const result = await this.sendToStorage(file.buffer, mimeType, plan);

    let media: AdminMediaRow;
    try {
      media = await this.prisma.media.create({
        data: {
          cloudinaryPublicId: result.public_id,
          secureUrl: result.secure_url,
          type: mediaType,
          mimeType,
          altText,
          filename: originalFilename(file.originalname),
          sizeBytes: result.bytes ?? file.buffer.length,
          checksum,
          visibility: plan.visibility,
          width: result.width ?? null,
          height: result.height ?? null,
          uploadedById: actorId,
        },
        select: ADMIN_SELECT,
      });
    } catch (error) {
      await this.destroyQuietly(result.public_id, plan);
      this.logger.error(
        `Stored ${result.public_id} but could not create its Media record: ${describeError(error)}`,
      );
      throw new BadGatewayException(
        'The file reached storage but could not be recorded. Nothing was saved — please upload it again.',
      );
    }

    await this.audit.record({
      action: 'MEDIA_UPLOADED',
      entityType: 'Media',
      entityId: media.id,
      actorId,
      after: {
        cloudinaryPublicId: media.cloudinaryPublicId,
        type: media.type,
        visibility: media.visibility,
        sizeBytes: media.sizeBytes,
      },
      ipAddress,
    });

    return {
      ...serializeMedia(media),
      duplicate: await this.findTwin(checksum, media.id),
    };
  }

  /**
   * Swaps the bytes behind an existing record, keeping its id, its alt text and
   * every reference the site already has to it.
   *
   * Overwriting the same Cloudinary public id (rather than uploading a new
   * asset and pointing the row at it) is what makes this safe: there is never a
   * moment where the record names a file that does not exist, and there is
   * never a second copy left behind. Verified against this account — after an
   * overwrite, the signed address serves the new bytes with the new checksum.
   */
  async replaceFile(
    id: string,
    file: Express.Multer.File,
    actorId: string,
    ipAddress?: string,
  ) {
    this.assertStorageConfigured();
    const before = await this.prisma.media.findUnique({
      where: { id },
      select: ADMIN_SELECT,
    });
    if (!before) throw new NotFoundException('Media not found');
    this.assertLibraryRecord(before);

    const { mediaType, mimeType } = classifyUpload(file.buffer, file.mimetype);
    if (mediaType !== before.type) {
      throw new BadRequestException(
        `This record holds a ${before.type.toLowerCase()}; the replacement must be the same kind of file. Delete it and upload the new one instead.`,
      );
    }
    const plan = planFor(mediaType);
    const checksum = sha256(file.buffer);
    const result = await this.sendToStorage(
      file.buffer,
      mimeType,
      plan,
      withoutExtension(before.cloudinaryPublicId),
    );

    const media = await this.prisma.media.update({
      where: { id },
      data: {
        // Cloudinary keeps the public id and appends its own version, so the
        // stored delivery URL changes even though the location does not.
        secureUrl: result.secure_url,
        mimeType,
        filename: originalFilename(file.originalname) ?? before.filename,
        sizeBytes: result.bytes ?? file.buffer.length,
        checksum,
        width: result.width ?? null,
        height: result.height ?? null,
      },
      select: ADMIN_SELECT,
    });

    await this.audit.record({
      action: 'CONTENT_UPDATED',
      entityType: 'Media',
      entityId: id,
      actorId,
      before: {
        cloudinaryPublicId: before.cloudinaryPublicId,
        sizeBytes: before.sizeBytes,
        mimeType: before.mimeType,
      },
      after: {
        cloudinaryPublicId: media.cloudinaryPublicId,
        sizeBytes: media.sizeBytes,
        mimeType: media.mimeType,
        change: 'file-replaced',
      },
      ipAddress,
    });

    return {
      ...serializeMedia(media),
      duplicate: await this.findTwin(checksum, media.id),
    };
  }

  /**
   * Reads a file's bytes for serving.
   *
   * The address fetched is derived from the row's own public id and visibility
   * — never from a URL a client supplied — and it is fetched with a timeout so
   * a stalled upstream cannot pin a response open. Upstream failures are
   * reported as what they are: a 404 from storage means the file is genuinely
   * gone, a 401 or 403 means the storage account is refusing delivery (a
   * configuration problem worth fixing), and anything else is a bad gateway.
   * Collapsing all three into 404 is what made the original document bug look
   * like missing files instead of an ACL refusal.
   */
  async streamById(id: string): Promise<MediaStream> {
    const media = await this.findStreamable(id);
    this.assertLibraryRecord(media);
    return this.openStream(media);
  }

  /**
   * Serves a profile picture to a caller that has already been established as
   * allowed to see it, which is the only reason this can skip the library guard
   * that `streamById` applies.
   */
  async streamAvatarById(id: string): Promise<MediaStream> {
    const media = await this.findStreamable(id);
    if (!media.cloudinaryPublicId.startsWith(AVATAR_PUBLIC_ID_PREFIX)) {
      throw new NotFoundException('Media not found');
    }
    return this.openStream(media);
  }

  private async findStreamable(id: string) {
    const media = await this.prisma.media.findUnique({
      where: { id },
      select: {
        cloudinaryPublicId: true,
        secureUrl: true,
        mimeType: true,
        filename: true,
        altText: true,
        sizeBytes: true,
        type: true,
        visibility: true,
      },
    });
    if (!media) throw new NotFoundException('Media not found');
    return media;
  }

  private async openStream(
    media: Awaited<ReturnType<MediaService['findStreamable']>>,
  ): Promise<MediaStream> {
    const id = media.cloudinaryPublicId;
    const url = this.deliveryUrl(media);
    let upstream: Response;
    try {
      upstream = await fetch(url, {
        signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
        redirect: 'follow',
      });
    } catch (error) {
      this.logger.warn(
        `Could not reach storage for ${id}: ${describeError(error)}`,
      );
      throw new BadGatewayException('Could not reach media storage');
    }
    if (!upstream.ok) {
      await upstream.body?.cancel().catch(() => undefined);
      if (upstream.status === 404) {
        throw new NotFoundException('This file is no longer in storage');
      }
      this.logger.warn(
        `Storage refused delivery of ${id} with HTTP ${upstream.status} (${upstream.headers.get('x-cld-error') ?? 'no detail'})`,
      );
      throw new BadGatewayException(
        upstream.status === 401 || upstream.status === 403
          ? 'Media storage refused to deliver this file. Check the storage account delivery settings.'
          : `Media storage responded with HTTP ${upstream.status}`,
      );
    }
    if (!upstream.body) {
      throw new NotFoundException('This file is empty or no longer available');
    }

    const extension =
      (media.mimeType ? MIME_TO_EXTENSION[media.mimeType] : undefined) ??
      extensionFromPublicId(media.cloudinaryPublicId);
    const contentType =
      media.mimeType ??
      (extension ? EXTENSION_TO_MIME[extension] : undefined) ??
      upstream.headers.get('content-type') ??
      'application/octet-stream';
    const contentLengthHeader =
      upstream.headers.get('content-length') ??
      (media.sizeBytes ? String(media.sizeBytes) : null);

    return {
      stream: Readable.fromWeb(
        upstream.body as unknown as import('stream/web').ReadableStream,
      ),
      contentType,
      contentLength: contentLengthHeader
        ? Number(contentLengthHeader)
        : undefined,
      extension,
      filename: media.filename ?? undefined,
      altText: media.altText,
    };
  }

  /**
   * A usable address for a row's bytes, valid for
   * `MEDIA_SIGNATURE_TTL_SECONDS` when it has to be signed.
   *
   * Kept private on purpose: nothing outside this service may hand a storage
   * address to a browser, because for SIGNED rows that address is the only
   * thing standing between the file and anyone who guesses it.
   */
  private deliveryUrl(media: {
    cloudinaryPublicId: string;
    secureUrl: string;
    mimeType: string | null;
    type: MediaType;
    visibility: MediaVisibility;
  }): string {
    this.assertStorageConfigured();
    const form = storedFormOf(media);
    if (media.visibility === MediaVisibility.PUBLIC) {
      return media.secureUrl;
    }
    const extension =
      (media.mimeType ? MIME_TO_EXTENSION[media.mimeType] : undefined) ??
      extensionFromPublicId(media.cloudinaryPublicId);
    if (!extension) {
      throw new BadGatewayException(
        'This stored file has no recognisable format, so storage will not deliver it',
      );
    }
    return cloudinary.utils.private_download_url(
      media.cloudinaryPublicId,
      extension,
      {
        resource_type: form.resourceType,
        expires_at: Math.floor(Date.now() / 1000) + MEDIA_SIGNATURE_TTL_SECONDS,
      },
    );
  }

  async update(
    id: string,
    dto: UpdateMediaDto,
    actorId: string,
    ipAddress?: string,
  ) {
    const before = await this.getById(id);
    const media = await this.prisma.media.update({
      where: { id },
      data: dto,
      select: ADMIN_SELECT,
    });
    await this.audit.record({
      action: 'CONTENT_UPDATED',
      entityType: 'Media',
      entityId: id,
      actorId,
      before: this.auditSnapshot(before),
      after: this.auditSnapshot(media),
      ipAddress,
    });
    return serializeMedia(media);
  }

  /**
   * Stores a profile picture and returns its record, without touching any User
   * row — deciding who it belongs to is the callers' business, and for a
   * replacement that has to happen inside one transaction with the old picture
   * being released.
   *
   * `altText` is a fixed phrase rather than the person's address on purpose:
   * alt text is content that gets rendered, and an email address does not belong
   * in an image description.
   */
  async storeAvatar(
    file: Express.Multer.File,
    actorId: string,
    ipAddress?: string,
  ) {
    this.assertStorageConfigured();
    const { mediaType, mimeType } = classifyUpload(file.buffer, file.mimetype);
    if (mediaType !== MediaType.IMAGE) {
      throw new BadRequestException('A profile picture must be an image.');
    }
    // Refused even though the library accepts SVG: this route serves bytes
    // inline from the application's own origin, and a top-level SVG document is
    // a script host. A vector logo is not what a face-shaped avatar is for.
    if (mimeType === 'image/svg+xml') {
      throw new BadRequestException(
        'A profile picture must be a photo in PNG, JPEG, WebP or GIF format.',
      );
    }
    const plan = planFor(mediaType, true);
    const result = await this.sendToStorage(file.buffer, mimeType, plan);

    let media: AdminMediaRow;
    try {
      media = await this.prisma.media.create({
        data: {
          cloudinaryPublicId: result.public_id,
          secureUrl: result.secure_url,
          type: mediaType,
          mimeType,
          altText: 'Profile photo',
          filename: originalFilename(file.originalname),
          sizeBytes: result.bytes ?? file.buffer.length,
          checksum: sha256(file.buffer),
          visibility: plan.visibility,
          width: result.width ?? null,
          height: result.height ?? null,
          uploadedById: actorId,
        },
        select: ADMIN_SELECT,
      });
    } catch (error) {
      await this.destroyQuietly(result.public_id, plan);
      this.logger.error(
        `Stored avatar ${result.public_id} but could not record it: ${describeError(error)}`,
      );
      throw new BadGatewayException(
        'The image reached storage but could not be recorded. Nothing was saved — please try again.',
      );
    }

    await this.audit.record({
      action: 'MEDIA_UPLOADED',
      entityType: 'Media',
      entityId: media.id,
      actorId,
      after: {
        cloudinaryPublicId: media.cloudinaryPublicId,
        type: media.type,
        visibility: media.visibility,
        purpose: 'avatar',
      },
      ipAddress,
    });

    return serializeMedia(media);
  }

  /**
   * What still points at this file.
   *
   * Most of the site's media relations are `ON DELETE SET NULL`, so deleting a
   * referenced row does not fail — it quietly removes a hero image, a partner
   * logo or a published article's cover. That is the "references remain valid"
   * requirement, and the only honest way to honour it is to ask first and
   * refuse. `Download.file` is `RESTRICT`, so a file attached to a download
   * cannot be removed by any route at all.
   */
  async findReferences(id: string): Promise<MediaReferences[]> {
    // Bare noun phrases, not "a download file": the delete path counts them, and
    // counting produced "still used by 1 a download file".
    const checks: Array<[string, () => Promise<number>]> = [
      [
        'program hero image',
        () => this.prisma.program.count({ where: { heroImageId: id } }),
      ],
      [
        'program gallery',
        () =>
          this.prisma.program.count({
            where: { galleryMedia: { some: { id } } },
          }),
      ],
      [
        'partner logo',
        () => this.prisma.partner.count({ where: { logoId: id } }),
      ],
      [
        'team member photo',
        () => this.prisma.teamMember.count({ where: { photoId: id } }),
      ],
      [
        'blog post cover',
        () => this.prisma.blogPost.count({ where: { coverImageId: id } }),
      ],
      [
        'article cover',
        () => this.prisma.article.count({ where: { coverImageId: id } }),
      ],
      [
        'spotlight cover',
        () => this.prisma.spotlight.count({ where: { coverImageId: id } }),
      ],
      [
        'download banner image',
        () => this.prisma.download.count({ where: { bannerImageId: id } }),
      ],
      [
        'download file',
        () => this.prisma.download.count({ where: { fileId: id } }),
      ],
      [
        'administrator profile picture',
        () => this.prisma.user.count({ where: { avatarMediaId: id } }),
      ],
    ];
    const counts = await Promise.all(checks.map(([, run]) => run()));
    return checks
      .map(([label], index) => ({ label, count: counts[index] }))
      .filter((entry) => entry.count > 0);
  }

  /**
   * Removes the record first, then the bytes.
   *
   * Deleting the stored file before the row would mean that a database failure
   * leaves the site pointing at bytes that no longer exist — every page using
   * it breaks with no way back. Deleting the row first means the worst case is
   * an unreachable file in storage, which is reported in the response and in
   * the log instead of being passed off as success.
   *
   * `resource_type` and `type` must both be right: Cloudinary answers
   * `{"result":"ok"}` to a destroy call that named the wrong resource type
   * while leaving the asset in place, so an untyped destroy looks like cleanup
   * that worked.
   */
  async remove(
    id: string,
    actorId: string,
    ipAddress?: string,
  ): Promise<{ mediaId: string; storageRemoved: boolean }> {
    return this.removeById(id, actorId, ipAddress, false);
  }

  /**
   * Releases a profile picture that no account points at any more.
   *
   * `remove()` refuses every row under the avatars prefix, and that is right for
   * the library routes — but the replacement path in UsersService used it anyway,
   * so the displaced picture threw NotFound, the caller read that as "already
   * gone", and each new upload left the previous one in storage with no pointer
   * and no way back. This is the same deletion with the prefix check inverted: it
   * can only ever reach an avatar, never a content asset.
   */
  async releaseAvatar(
    id: string,
    actorId: string,
    ipAddress?: string,
  ): Promise<{ mediaId: string; storageRemoved: boolean }> {
    return this.removeById(id, actorId, ipAddress, true);
  }

  private async removeById(
    id: string,
    actorId: string,
    ipAddress: string | undefined,
    avatarOnly: boolean,
  ): Promise<{ mediaId: string; storageRemoved: boolean }> {
    const before = await this.prisma.media.findUnique({
      where: { id },
      select: ADMIN_SELECT,
    });
    if (!before) throw new NotFoundException('Media not found');
    if (avatarOnly) {
      if (!before.cloudinaryPublicId.startsWith(AVATAR_PUBLIC_ID_PREFIX)) {
        throw new NotFoundException('Media not found');
      }
    } else {
      this.assertLibraryRecord(before);
    }

    const references = await this.findReferences(id);
    if (references.length > 0) {
      throw new ConflictException(
        `This file is still used by ${references
          .map((ref) => `${ref.count} ${pluralize(ref.label, ref.count)}`)
          .join(', ')}. Remove it there first.`,
      );
    }

    let media: AdminMediaRow;
    try {
      media = await this.prisma.media.delete({
        where: { id },
        select: ADMIN_SELECT,
      });
    } catch (error) {
      // P2003 = a foreign key appeared between the reference check and the
      // delete. Report it as the conflict it is rather than as a server error.
      if ((error as { code?: string }).code === 'P2003') {
        throw new ConflictException(
          'This file was used by something else while it was being deleted. Nothing was removed.',
        );
      }
      throw error;
    }

    const storageRemoved = await this.destroy(before.cloudinaryPublicId, media);
    await this.audit.record({
      action: 'MEDIA_DELETED',
      entityType: 'Media',
      entityId: id,
      actorId,
      before: this.auditSnapshot(before),
      after: { storageRemoved },
      ipAddress,
    });
    return { mediaId: id, storageRemoved };
  }

  /**
   * Destroys a stored asset and reports the truth about it, without throwing.
   * Used by the compensation path in `upload()`, where the request has already
   * failed for a different reason and must not be masked by a cleanup error.
   */
  private async destroyQuietly(
    publicId: string,
    plan: Pick<UploadPlan, 'resourceType' | 'cloudinaryType'>,
  ): Promise<boolean> {
    try {
      // The SDK types this response as `any`; the only field anyone reads is the
      // result string, so name that rather than trusting whatever arrives.
      const result = (await cloudinary.uploader.destroy(publicId, {
        resource_type: plan.resourceType,
        type: plan.cloudinaryType,
      })) as { result?: string };
      return result.result === 'ok';
    } catch (error) {
      this.logger.warn(
        `Cleanup of ${publicId} failed: ${describeError(error)}`,
      );
      return false;
    }
  }

  private async destroy(
    publicId: string,
    media: { type: MediaType; visibility: MediaVisibility },
  ): Promise<boolean> {
    const removed = await this.destroyQuietly(publicId, storedFormOf(media));
    if (!removed) {
      this.logger.warn(
        `The record for ${publicId} was deleted but the stored file was not. It is unreachable and should be removed from the storage account directly.`,
      );
    }
    return removed;
  }

  private async sendToStorage(
    buffer: Buffer,
    mimeType: string,
    plan: UploadPlan,
    publicId?: string,
  ): Promise<UploadApiResponse> {
    const id = publicId ?? `${plan.publicIdPrefix}/${randomUUID().slice(0, 8)}`;
    // Cloudinary cannot guess an extension for a `raw` asset, and the
    // extension is what its delivery layer uses to pick a Content-Type. Every
    // raw upload therefore names its own format, including the profile
    // pictures that are raw by choice.
    const format =
      plan.resourceType === 'raw' ? MIME_TO_EXTENSION[mimeType] : undefined;

    return new Promise((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          resource_type: plan.resourceType,
          type: plan.cloudinaryType,
          public_id: id,
          // Replacing a file means overwriting its own address; without this a
          // second upload to the same id is refused and the record is left
          // pointing at bytes Cloudinary never stored.
          overwrite: true,
          ...(format ? { format } : {}),
        },
        (error, result) => {
          if (error || !result) {
            reject(this.storageFailure(error));
            return;
          }
          resolve(result);
        },
      );
      uploadStream.on('error', (streamError: unknown) => {
        reject(this.storageFailure(streamError));
      });
      uploadStream.end(buffer);
    });
  }

  /** Turns an SDK failure into something an administrator can act on. */
  private storageFailure(error: unknown): Error {
    const status = (error as { http_code?: number } | undefined)?.http_code;
    const detail = describeError(error);
    if (status === 429) {
      return new ServiceUnavailableException(
        'Media storage is rate limiting this server. Wait a moment and try again.',
      );
    }
    if (status && status >= 500) {
      return new BadGatewayException(
        'Media storage is unavailable right now. Nothing was saved — please try again.',
      );
    }
    this.logger.warn(`Storage rejected an upload: ${detail}`);
    return new BadRequestException(
      // Cloudinary's own rejection reasons are useful and not sensitive
      // ("Invalid image file", "Format is not supported"), so pass them on.
      detail
        ? `The file was not accepted: ${detail}`
        : 'The file was not accepted by media storage.',
    );
  }

  /**
   * Another record holding byte-identical content. Reported, never enforced:
   * publishing the same document twice on purpose is legitimate, and refusing
   * it would be a functional regression in exchange for tidiness.
   */
  private async findTwin(checksum: string, excludeId: string) {
    const prior = await this.prisma.media.findFirst({
      where: { checksum, NOT: { id: excludeId } },
      select: {
        id: true,
        filename: true,
        altText: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'asc' },
    });
    return prior;
  }

  private auditSnapshot(media: {
    cloudinaryPublicId: string;
    type: string;
    altText: string;
  }) {
    return {
      cloudinaryPublicId: media.cloudinaryPublicId,
      type: media.type,
      altText: media.altText,
    };
  }
}

/**
 * The stored URL is withheld unless the asset is genuinely public.
 *
 * For SIGNED rows the value in the database would fetch a 401 in a browser
 * anyway, and publishing it in a JSON response is exactly how a private file
 * becomes a public one. Clients use the API's own streaming route instead.
 */
function serializeMedia<
  T extends { secureUrl: string; visibility: MediaVisibility },
>(row: T) {
  return {
    ...row,
    secureUrl: row.visibility === MediaVisibility.PUBLIC ? row.secureUrl : null,
  };
}

function sha256(buffer: Buffer): string {
  return createHash('sha256').update(buffer).digest('hex');
}

/**
 * The name the file had on the administrator's machine, ready to store.
 * Browsers send the whole path-free basename; anything else this returns came
 * from a non-browser client and is reduced to something a Content-Disposition
 * header can legally carry (see download-filename.util.ts).
 */
function originalFilename(name: string | undefined): string | null {
  if (!name) return null;
  const base = name.replace(/\\/g, '/').split('/').pop()?.trim();
  return base ? base.slice(0, 200) : null;
}

// A `raw` public id comes back from Cloudinary with its format appended
// ("…/doc-1a2b3c4d.pdf"). Feeding that straight back as the `public_id` of a
// replacement upload would ask for "…doc-1a2b3c4d.pdf.pdf", so strip it; ids
// this app generates are always "<prefix>/<8 hex characters>" and a trailing
// dot can only ever be the format Cloudinary added.
function withoutExtension(publicId: string): string {
  return publicId.replace(/\.[a-z0-9]{1,5}$/i, '');
}

function describeError(error: unknown): string {
  if (error instanceof Error) return error.message.slice(0, 300);
  if (typeof error === 'string') return error.slice(0, 300);
  return '';
}

// Cloudinary public IDs look like "folder/name.ext" for image/video (always
// auto-detected) and, for documents uploaded after the upload-time `format`
// fix, "folder/name.pdf" too. Older raw uploads predating that fix have no
// extension here at all, in which case this returns undefined and the
// caller falls back to the stored mimeType instead.
function extensionFromPublicId(publicId: string): string | undefined {
  const match = /\.([a-zA-Z0-9]{1,8})$/.exec(publicId);
  return match?.[1]?.toLowerCase();
}
