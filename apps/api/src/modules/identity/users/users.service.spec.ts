/* eslint-disable @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access */
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { UsersService } from './users.service';
import { MediaService } from '../../media/media.service';

const PNG_BYTES = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAYAAACNMs+9AAAAFUlEQVR42mP8z8BQz0AEYBxVSF+FAP5FDvcfRYWgAAAAAElFTkSuQmCC',
  'base64',
);

function avatarFile(overrides: Partial<Express.Multer.File> = {}) {
  return {
    fieldname: 'file',
    originalname: 'me.png',
    encoding: '7bit',
    mimetype: 'image/png',
    size: PNG_BYTES.length,
    buffer: PNG_BYTES,
    destination: '',
    filename: '',
    path: '',
    stream: undefined as never,
    ...overrides,
  };
}

describe('UsersService profile picture', () => {
  let prisma: any;
  let media: {
    storeAvatar: jest.Mock;
    releaseAvatar: jest.Mock;
    remove: jest.Mock;
    streamAvatarById: jest.Mock;
  };
  let service: UsersService;
  const steps: string[] = [];

  beforeEach(() => {
    jest.clearAllMocks();
    prisma = {
      user: {
        findUnique: jest.fn(),
        findUniqueOrThrow: jest.fn(),
        findMany: jest.fn(),
        count: jest.fn(),
        update: jest.fn().mockImplementation(() => {
          steps.push('pointer');
          return Promise.resolve({});
        }),
      },
    };
    media = {
      storeAvatar: jest.fn().mockImplementation(() => {
        steps.push('store');
        return Promise.resolve({
          id: 'avatar-new',
          filename: 'me.png',
          sizeBytes: 20480,
          width: 200,
          height: 200,
        });
      }),
      releaseAvatar: jest.fn().mockImplementation((id: string) => {
        steps.push(`release:${id}`);
        return Promise.resolve({ mediaId: id, storageRemoved: true });
      }),
      // The library delete. A personal picture must never be routed through it —
      // that method refuses every avatar row, which used to make the release a
      // silent no-op and leave each superseded photo in storage forever.
      remove: jest.fn(),
      streamAvatarById: jest.fn().mockResolvedValue({ stream: 'bytes' }),
    };
    service = new UsersService(
      prisma,
      {} as any,
      {} as any,
      { record: jest.fn().mockResolvedValue(undefined) } as any,
      media as unknown as MediaService,
    );
    steps.length = 0;
  });

  it('stores the new bytes, moves the pointer, then releases the old record', async () => {
    prisma.user.findUniqueOrThrow.mockResolvedValue({
      avatarMediaId: 'avatar-old',
    });

    const result = await service.setAvatar('user-1', avatarFile(), '127.0.0.1');

    expect(steps).toEqual(['store', 'pointer', 'release:avatar-old']);
    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: 'user-1' },
      data: { avatarMediaId: 'avatar-new' },
    });
    expect(result).toMatchObject({
      avatarMediaId: 'avatar-new',
      previousReleased: true,
    });
  });

  it('releases the displaced picture with the avatar-scoped delete', async () => {
    prisma.user.findUniqueOrThrow.mockResolvedValue({
      avatarMediaId: 'avatar-old',
    });

    await service.setAvatar('user-1', avatarFile(), '127.0.0.1');

    // MediaService.remove refuses every row under the avatars prefix, so calling
    // it here reported "already gone" and left each superseded photo in storage
    // with nothing pointing at it and no route that could delete it.
    expect(media.releaseAvatar).toHaveBeenCalledWith(
      'avatar-old',
      'user-1',
      '127.0.0.1',
    );
    expect(media.remove).not.toHaveBeenCalled();
  });

  it('keeps an existing picture untouched when the upload fails', async () => {
    prisma.user.findUniqueOrThrow.mockResolvedValue({
      avatarMediaId: 'avatar-old',
    });
    media.storeAvatar.mockRejectedValue(
      new BadRequestException('not an image'),
    );

    await expect(service.setAvatar('user-1', avatarFile())).rejects.toThrow(
      BadRequestException,
    );
    expect(prisma.user.update).not.toHaveBeenCalled();
    expect(media.releaseAvatar).not.toHaveBeenCalled();
  });

  it('reports an unreleasable previous picture without failing the save', async () => {
    prisma.user.findUniqueOrThrow.mockResolvedValue({
      avatarMediaId: 'avatar-old',
    });
    media.releaseAvatar.mockRejectedValue(new Error('storage unreachable'));

    const result = await service.setAvatar('user-1', avatarFile());

    expect(result).toMatchObject({
      avatarMediaId: 'avatar-new',
      previousReleased: false,
    });
  });

  it('clears the pointer before deleting, so the reference check cannot block removal', async () => {
    prisma.user.findUniqueOrThrow.mockResolvedValue({
      avatarMediaId: 'avatar-old',
    });
    steps.length = 0;

    const result = await service.removeAvatar('user-1');

    expect(steps).toEqual(['pointer', 'release:avatar-old']);
    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: 'user-1' },
      data: { avatarMediaId: null },
    });
    expect(result).toEqual({ avatarMediaId: null, storageRemoved: true });
  });

  it('treats removing an absent picture as success, not an error', async () => {
    prisma.user.findUniqueOrThrow.mockResolvedValue({ avatarMediaId: null });

    await expect(service.removeAvatar('user-1')).resolves.toEqual({
      avatarMediaId: null,
      storageRemoved: true,
    });
    expect(prisma.user.update).not.toHaveBeenCalled();
    expect(media.releaseAvatar).not.toHaveBeenCalled();
  });

  it('has no bytes to serve for an account with no picture', async () => {
    prisma.user.findUnique.mockResolvedValue({ avatarMediaId: null });

    await expect(service.avatarStream('user-1')).rejects.toThrow(
      NotFoundException,
    );
    expect(media.streamAvatarById).not.toHaveBeenCalled();
  });

  it('serves the picture the pointer names', async () => {
    prisma.user.findUnique.mockResolvedValue({ avatarMediaId: 'avatar-1' });

    await expect(service.avatarStream('user-1')).resolves.toMatchObject({
      stream: 'bytes',
    });
    expect(media.streamAvatarById).toHaveBeenCalledWith('avatar-1');
  });
});
