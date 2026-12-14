import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
  Req,
  Res,
  StreamableFile,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import type { Request, Response } from 'express';
import { PrivilegedRole } from '@prisma/client';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/guards/jwt-auth.guard';
import { UsersService } from './users.service';
import { CreateUserDto } from './dto/create-user.dto';
import type { MediaStream } from '../../media/media.service';
import { buildInlineDisposition } from '../../media/download-filename.util';
import {
  AVATAR_MAX_BYTES,
  IMAGE_MIME_TYPES,
} from '../../media/media.constants';

// A profile picture is a picture, at most: the same declared-type gate the
// media library uses, and the same in-memory ceiling the service verifies
// against the real bytes afterwards.
const AVATAR_INTERCEPTOR_OPTIONS = {
  storage: memoryStorage(),
  limits: { fileSize: AVATAR_MAX_BYTES },
  fileFilter: (
    _req: Request,
    file: Express.Multer.File,
    callback: (error: Error | null, acceptFile: boolean) => void,
  ) => {
    if (!IMAGE_MIME_TYPES.has(file.mimetype)) {
      callback(
        new BadRequestException('A profile picture must be an image'),
        false,
      );
      return;
    }
    callback(null, true);
  },
};

// Only ever applied to a response that actually carries picture bytes.
const AVATAR_CACHE_CONTROL = 'private, max-age=31536000, immutable';

function inlineFile(media: MediaStream): StreamableFile {
  return new StreamableFile(media.stream, {
    type: media.contentType,
    disposition: buildInlineDisposition(
      media.filename ??
        `profile-photo${media.extension ? `.${media.extension}` : ''}`,
    ),
    length: media.contentLength,
  });
}

@Controller('users')
@UseGuards(JwtAuthGuard, RolesGuard)
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Post()
  @Roles(PrivilegedRole.SUPER_ADMINISTRATOR)
  create(@CurrentUser() actor: AuthenticatedUser, @Body() dto: CreateUserDto) {
    return this.users.createStaffUser(actor.id, dto);
  }

  // DELETE is the verb an administrator expects, but the effect is a soft
  // delete: the row is retained so the audit trail keeps resolving actors.
  // 200 rather than 204 because the updated user is returned, letting the UI
  // re-render the row instead of guessing at the new state.
  @Delete(':id')
  @HttpCode(200)
  @Roles(PrivilegedRole.SUPER_ADMINISTRATOR)
  deactivate(@CurrentUser() actor: AuthenticatedUser, @Param('id') id: string) {
    return this.users.deactivate(actor.id, id);
  }

  @Post(':id/reactivate')
  @HttpCode(200)
  @Roles(PrivilegedRole.SUPER_ADMINISTRATOR)
  reactivate(@CurrentUser() actor: AuthenticatedUser, @Param('id') id: string) {
    return this.users.reactivate(actor.id, id);
  }

  @Get()
  @Roles(PrivilegedRole.ADMINISTRATOR, PrivilegedRole.SUPER_ADMINISTRATOR)
  list(@Query('skip') skip?: string, @Query('take') take?: string) {
    const skipNum = Number.parseInt(skip ?? '0', 10) || 0;
    const takeNum = Math.min(Number.parseInt(take ?? '20', 10) || 20, 100);
    return this.users.listStaff(skipNum, takeNum);
  }

  @Get(':id')
  @Roles(PrivilegedRole.ADMINISTRATOR, PrivilegedRole.SUPER_ADMINISTRATOR)
  getById(@Param('id') id: string) {
    return this.users.getById(id);
  }

  // --- Profile picture -------------------------------------------------------
  //
  // No @Roles on the `me` routes: every authenticated administrator may manage
  // their own photo, and `req.user.id` — set fresh from the database by
  // JwtAuthGuard on each request, never read from the token — is the only id
  // this can act on. A person cannot reach someone else's picture through them,
  // because there is no id parameter to forge.

  @Post('me/avatar')
  @HttpCode(200)
  @UseInterceptors(FileInterceptor('file', AVATAR_INTERCEPTOR_OPTIONS))
  setAvatar(
    @CurrentUser() actor: AuthenticatedUser,
    @UploadedFile() file: Express.Multer.File,
    @Req() req: Request,
  ) {
    if (!file) {
      throw new BadRequestException('No image provided');
    }
    return this.users.setAvatar(actor.id, file, req.ip);
  }

  @Delete('me/avatar')
  @HttpCode(200)
  removeAvatar(@CurrentUser() actor: AuthenticatedUser, @Req() req: Request) {
    return this.users.removeAvatar(actor.id, req.ip);
  }

  // Served inline rather than as an attachment so an <img> element can render
  // it, and with the storage address kept entirely out of the response: the
  // browser only ever knows this same-origin URL, which re-checks the session.
  //
  // Cacheable for a year because the client appends the media row's id as `?v=`
  // — a new upload produces a new id, so a new URL, and no revalidation is
  // needed for the picture to change. `no-store` here would re-stream the image
  // through the API on every admin navigation to protect against staleness the
  // versioned URL already makes impossible.
  //
  // Set after the stream resolves rather than with `@Header`, because decorator
  // headers are also sent with the error response: an account with no picture
  // would cache its own 404 as immutable for a year, and the photo uploaded next
  // week would keep looking absent in that tab.
  @Get('me/avatar/file')
  async avatarFile(
    @CurrentUser() actor: AuthenticatedUser,
    @Res({ passthrough: true }) res: Response,
  ) {
    const media = await this.users.avatarStream(actor.id);
    res.setHeader('Cache-Control', AVATAR_CACHE_CONTROL);
    return inlineFile(media);
  }

  // Lets the Accounts list show who is who. Guarded by the same roles that
  // already allow reading the list itself.
  @Get(':id/avatar/file')
  @HttpCode(200)
  @Roles(PrivilegedRole.ADMINISTRATOR, PrivilegedRole.SUPER_ADMINISTRATOR)
  async avatarFileOf(
    @Param('id') id: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    const media = await this.users.avatarStream(id);
    res.setHeader('Cache-Control', AVATAR_CACHE_CONTROL);
    return inlineFile(media);
  }
}
