import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Header,
  Param,
  Patch,
  Post,
  Query,
  Req,
  StreamableFile,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import type { Request } from 'express';
import { PrivilegedRole } from '@prisma/client';
import { MediaService } from './media.service';
import { UpdateMediaDto } from './dto/update-media.dto';
import { UploadMediaDto } from './dto/upload-media.dto';
import { ListMediaDto } from './dto/list-media.dto';
import { JwtAuthGuard } from '../identity/auth/guards/jwt-auth.guard';
import { RolesGuard } from '../identity/auth/guards/roles.guard';
import { Roles } from '../identity/auth/decorators/roles.decorator';
import {
  ALLOWED_MEDIA_MIME_TYPES,
  MAX_MEDIA_UPLOAD_BYTES,
} from './media.constants';
import {
  buildContentDisposition,
  buildDownloadFilename,
  buildInlineDisposition,
} from './download-filename.util';

// Shared by upload and replace. The declared MIME type is a cheap first gate —
// it stops an obviously wrong part from ever being buffered — but it is the
// browser's claim, so media-file.util.ts verifies the bytes afterwards and
// applies the per-category size limit that multer cannot vary by type.
const UPLOAD_INTERCEPTOR_OPTIONS = {
  storage: memoryStorage(),
  limits: { fileSize: MAX_MEDIA_UPLOAD_BYTES },
  fileFilter: (
    _req: Request,
    file: Express.Multer.File,
    callback: (error: Error | null, acceptFile: boolean) => void,
  ) => {
    if (!ALLOWED_MEDIA_MIME_TYPES.has(file.mimetype)) {
      callback(
        new BadRequestException(`Unsupported file type: ${file.mimetype}`),
        false,
      );
      return;
    }
    callback(null, true);
  },
};

@Controller('media')
export class MediaController {
  constructor(private readonly media: MediaService) {}

  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(
    PrivilegedRole.CONTENT_EDITOR,
    PrivilegedRole.ADMINISTRATOR,
    PrivilegedRole.SUPER_ADMINISTRATOR,
  )
  list(@Query() query: ListMediaDto) {
    return this.media.list(query.skip ?? 0, query.take ?? 25, query.type);
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(
    PrivilegedRole.CONTENT_EDITOR,
    PrivilegedRole.ADMINISTRATOR,
    PrivilegedRole.SUPER_ADMINISTRATOR,
  )
  getById(@Param('id') id: string) {
    return this.media.getById(id);
  }

  // The API is the only thing the browser ever talks to for a download —
  // see media.service.ts's streamById doc comment for why (a Cloudinary URL
  // handed straight to the browser broke in production and can't reliably
  // force a download cross-origin anyway). Genuinely streams the bytes
  // through, never buffers the whole file in memory.
  @Get(':id/download')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(
    PrivilegedRole.CONTENT_EDITOR,
    PrivilegedRole.ADMINISTRATOR,
    PrivilegedRole.SUPER_ADMINISTRATOR,
  )
  // Nothing here is public, and a replaced file keeps this same address, so no
  // cache — shared or private — may hold a copy of it.
  @Header('Cache-Control', 'private, no-store')
  async download(@Param('id') id: string): Promise<StreamableFile> {
    const { stream, contentType, contentLength, extension, filename, altText } =
      await this.media.streamById(id);
    // The name the file arrived with wins. Alt text describes an image for a
    // screen reader, and using it as a filename produced "Annual report
    // cover.png.png"; it is only the fallback for rows stored before the
    // filename column existed.
    const downloadName = buildDownloadFilename(filename ?? altText, extension);
    return new StreamableFile(stream, {
      type: contentType,
      disposition: buildContentDisposition(downloadName),
      length: contentLength,
    });
  }

  // Preview route for the library grid and the content pickers. Privately
  // stored rows answer 401 when their Cloudinary address is opened directly,
  // so this is the only address that reliably renders in the browser. Inline
  // rather than attachment: an attachment disposition makes <img> and <video>
  // fail to paint, which defeats the purpose of serving a preview.
  @Get(':id/file')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(
    PrivilegedRole.CONTENT_EDITOR,
    PrivilegedRole.ADMINISTRATOR,
    PrivilegedRole.SUPER_ADMINISTRATOR,
  )
  @Header('Cache-Control', 'private, no-store')
  async file(@Param('id') id: string): Promise<StreamableFile> {
    const { stream, contentType, contentLength, extension, filename, altText } =
      await this.media.streamById(id);
    return new StreamableFile(stream, {
      type: contentType,
      disposition: buildInlineDisposition(
        buildDownloadFilename(filename ?? altText, extension),
      ),
      length: contentLength,
    });
  }

  @Post('upload')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(
    PrivilegedRole.CONTENT_EDITOR,
    PrivilegedRole.ADMINISTRATOR,
    PrivilegedRole.SUPER_ADMINISTRATOR,
  )
  @UseInterceptors(FileInterceptor('file', UPLOAD_INTERCEPTOR_OPTIONS))
  upload(
    @UploadedFile() file: Express.Multer.File,
    @Body() dto: UploadMediaDto,
    @Req() req: Request,
  ) {
    if (!file) {
      throw new BadRequestException('No file provided');
    }
    return this.media.upload(file, dto.altText, req.user!.id, req.ip);
  }

  // POST rather than PUT because the body is multipart and the operation is
  // "attach these new bytes to this record", not "replace the whole resource".
  @Post(':id/file')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(
    PrivilegedRole.CONTENT_EDITOR,
    PrivilegedRole.ADMINISTRATOR,
    PrivilegedRole.SUPER_ADMINISTRATOR,
  )
  @UseInterceptors(FileInterceptor('file', UPLOAD_INTERCEPTOR_OPTIONS))
  replace(
    @Param('id') id: string,
    @UploadedFile() file: Express.Multer.File,
    @Req() req: Request,
  ) {
    if (!file) {
      throw new BadRequestException('No file provided');
    }
    return this.media.replaceFile(id, file, req.user!.id, req.ip);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(
    PrivilegedRole.CONTENT_EDITOR,
    PrivilegedRole.ADMINISTRATOR,
    PrivilegedRole.SUPER_ADMINISTRATOR,
  )
  update(
    @Param('id') id: string,
    @Body() dto: UpdateMediaDto,
    @Req() req: Request,
  ) {
    return this.media.update(id, dto, req.user!.id, req.ip);
  }

  // 200 with a body, not 204: whether the stored bytes actually went away is
  // information the administrator needs, because a record can be deleted while
  // the file it referenced survives, and that is cleanup someone has to do by
  // hand in the storage account.
  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(PrivilegedRole.ADMINISTRATOR, PrivilegedRole.SUPER_ADMINISTRATOR)
  remove(@Param('id') id: string, @Req() req: Request) {
    return this.media.remove(id, req.user!.id, req.ip);
  }
}
