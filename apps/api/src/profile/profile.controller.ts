import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Post,
  Put,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';

import { CsrfGuard } from '../auth/csrf.guard';
import { SessionGuard } from '../auth/session.guard';
import { DeleteAccountDto, UpdateProfileDto } from '../auth/dto/auth.dto';
import { AuthUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { DatabaseConfiguredGuard } from '../common/database/database.guard';
import { ProfileService } from './profile.service';

@Controller()
@UseGuards(DatabaseConfiguredGuard, SessionGuard, CsrfGuard)
export class ProfileController {
  constructor(private readonly profile: ProfileService) {}

  @Get('profile')
  get(@CurrentUser() user: AuthUser) {
    return this.profile.get(user.id);
  }

  @Put('profile')
  update(@CurrentUser() user: AuthUser, @Body() dto: UpdateProfileDto) {
    return this.profile.update(user.id, dto);
  }

  @Post('profile/picture')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: 2 * 1024 * 1024 },
    }),
  )
  upload(
    @CurrentUser() user: AuthUser,
    @UploadedFile() file: Express.Multer.File,
  ) {
    return this.profile.uploadPicture(user.id, file);
  }

  @Delete('account')
  @HttpCode(204)
  async deleteAccount(
    @CurrentUser() user: AuthUser,
    @Body() dto: DeleteAccountDto,
  ): Promise<void> {
    await this.profile.deleteAccount(user.id, dto);
  }
}
