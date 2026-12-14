import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { RolesModule } from '../roles/roles.module';
import { AuditLogModule } from '../../audit/audit.module';
import { MediaModule } from '../../media/media.module';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';

@Module({
  // MediaModule is what actually stores a profile picture; it depends on
  // AuthModule only, so this direction cannot form a module cycle.
  imports: [AuthModule, RolesModule, AuditLogModule, MediaModule],
  controllers: [UsersController],
  providers: [UsersService],
  exports: [UsersService],
})
export class UsersModule {}
