import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Request, Response } from 'express';

import { CurrentUser, AuthUser } from '../common/decorators/current-user.decorator';
import { Public, SkipCsrf } from '../common/decorators/public.decorator';
import { DatabaseConfiguredGuard } from '../common/database/database.guard';
import { SESSION_COOKIE } from './auth.constants';
import { AuthService } from './auth.service';
import { CsrfGuard } from './csrf.guard';
import { SessionGuard } from './session.guard';
import {
  EmailChangeConfirmDto,
  EmailChangeRequestDto,
  LoginDto,
  PasswordResetConfirmDto,
  PasswordResetRequestDto,
  ReauthenticateDto,
  RegisterDto,
} from './dto/auth.dto';

@Controller('auth')
@UseGuards(DatabaseConfiguredGuard, SessionGuard, CsrfGuard)
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @SkipCsrf()
  @Get('csrf')
  getCsrf(
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ csrfToken: string }> {
    const sessionId = req.cookies?.[SESSION_COOKIE] as string | undefined;
    return this.authService.getCsrf(sessionId, res);
  }

  @Public()
  @SkipCsrf()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('register')
  @HttpCode(201)
  register(
    @Body() dto: RegisterDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<unknown> {
    return this.authService.register(dto, res);
  }

  @Public()
  @SkipCsrf()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('login')
  login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<unknown> {
    return this.authService.login(dto, res);
  }

  @Post('logout')
  @HttpCode(204)
  async logout(
    @CurrentUser() user: AuthUser,
    @Res({ passthrough: true }) res: Response,
  ): Promise<void> {
    await this.authService.logout(user.sessionId, res);
  }

  @Get('me')
  me(@CurrentUser() user: AuthUser): Promise<unknown> {
    return this.authService.me(user.id);
  }

  @Public()
  @SkipCsrf()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('password-reset/request')
  passwordResetRequest(
    @Body() dto: PasswordResetRequestDto,
  ): Promise<{ ok: true }> {
    return this.authService.requestPasswordReset(dto);
  }

  @Public()
  @SkipCsrf()
  @Post('password-reset/confirm')
  @HttpCode(204)
  async passwordResetConfirm(
    @Body() dto: PasswordResetConfirmDto,
  ): Promise<void> {
    await this.authService.confirmPasswordReset(dto);
  }

  @Post('email-change/request')
  emailChangeRequest(
    @CurrentUser() user: AuthUser,
    @Body() dto: EmailChangeRequestDto,
  ): Promise<{ ok: true }> {
    return this.authService.requestEmailChange(user.id, dto);
  }

  @Public()
  @SkipCsrf()
  @Post('email-change/confirm')
  emailChangeConfirm(
    @Body() dto: EmailChangeConfirmDto,
  ): Promise<unknown> {
    return this.authService.confirmEmailChange(dto);
  }

  @Post('reauthenticate')
  reauthenticate(
    @CurrentUser() user: AuthUser,
    @Body() dto: ReauthenticateDto,
  ): Promise<{ reauthToken: string; expiresAt: string }> {
    return this.authService.reauthenticate(user.id, dto);
  }
}
