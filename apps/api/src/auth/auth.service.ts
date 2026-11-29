import { Inject, Injectable, Optional } from '@nestjs/common';
import {
  AppearanceMode,
  AuthTokenEntity,
  AuthTokenPurpose,
  SessionEntity,
  TimeFormat,
  UserEntity,
  UserPreferencesEntity,
} from '@task-management/database';
import { isPasswordLengthValid } from '@task-management/domain';
import * as argon2 from 'argon2';
import { createHash, randomBytes } from 'node:crypto';
import { DataSource, EntityManager } from 'typeorm';
import { Response } from 'express';

import { assertDatabaseConfigured } from '../common/database/database.guard';
import { AppException } from '../common/errors/app.exception';
import { MAIL_PORT, MailPort } from '../mail/mail.port';
import {
  EMAIL_CHANGE_TTL_MS,
  PASSWORD_RESET_TTL_MS,
  REAUTH_TTL_MS,
} from './auth.constants';
import { issueCsrfToken } from './csrf.guard';
import { toPreferencesDto, toUserDto } from './auth.mapper';
import { clearSessionCookie, setSessionCookie } from './session.guard';
import {
  EmailChangeConfirmDto,
  EmailChangeRequestDto,
  LoginDto,
  PasswordResetConfirmDto,
  PasswordResetRequestDto,
  ReauthenticateDto,
  RegisterDto,
} from './dto/auth.dto';

type AuthSessionPayload = {
  user: ReturnType<typeof toUserDto>;
  csrfToken: string;
  preferences: ReturnType<typeof toPreferencesDto>;
};

@Injectable()
export class AuthService {
  private readonly reauthStore = new Map<
    string,
    { userId: string; expiresAt: number }
  >();

  constructor(
    @Inject('DATABASE_CONFIGURED')
    private readonly databaseConfigured: boolean,
    @Inject(MAIL_PORT) private readonly mailer: MailPort,
    @Optional() private readonly dataSource?: DataSource,
  ) {}

  private ds(): DataSource {
    assertDatabaseConfigured(this.databaseConfigured);
    if (!this.dataSource) throw AppException.databaseUnavailable();
    return this.dataSource;
  }

  async getCsrf(sessionId: string | undefined, res: Response): Promise<{ csrfToken: string }> {
    const ds = this.ds();
    const sessionRepo = ds.getRepository(SessionEntity);
    if (sessionId) {
      const existing = await sessionRepo.findOne({ where: { id: sessionId } });
      if (existing) {
        return { csrfToken: issueCsrfToken(existing.csrfSecret) };
      }
    }
    // Anonymous bootstrap session for CSRF (no user yet) — ephemeral cookie session
    const csrfSecret = randomBytes(32).toString('hex');
    // Without a user we only return a token derived from a transient secret
    // stored in an unsigned cookie-less response for login/register forms.
    // Login/register will mint a real session.
    const anonSecret = csrfSecret;
    res.cookie('tm_csrf_bootstrap', anonSecret, {
      httpOnly: true,
      secure: process.env.COOKIE_SECURE === 'true' || process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 1000,
    });
    return { csrfToken: issueCsrfToken(anonSecret) };
  }

  async register(dto: RegisterDto, res: Response): Promise<AuthSessionPayload> {
    if (!isPasswordLengthValid(dto.password)) {
      throw AppException.validation('Password must be at least 15 characters', [
        { field: 'password', code: 'MIN_LENGTH', message: 'Minimum 15 characters' },
      ]);
    }
    const ds = this.ds();
    const users = ds.getRepository(UserEntity);
    const existing = await users.findOne({
      where: { email: dto.email.toLowerCase() },
    });
    if (existing) {
      throw AppException.validation('Email already registered', [
        { field: 'email', code: 'UNIQUE', message: 'Email already registered' },
      ]);
    }

    const passwordHash = await argon2.hash(dto.password, {
      type: argon2.argon2id,
    });

    return ds.transaction(async (manager) => {
      const user = manager.create(UserEntity, {
        email: dto.email.toLowerCase(),
        passwordHash,
        displayName: dto.displayName,
        version: 1,
      });
      await manager.save(user);

      const prefs = manager.create(UserPreferencesEntity, {
        userId: user.id,
        appearance: AppearanceMode.System,
        timeZone: dto.timeZone,
        dateFormat: 'DD/MM/YYYY',
        timeFormat: TimeFormat.TwelveHour,
        muteReminderDue: false,
        version: 1,
      });
      await manager.save(prefs);

      const session = await this.createSession(manager, user.id);
      setSessionCookie(res, session.id);
      return {
        user: toUserDto(user),
        csrfToken: issueCsrfToken(session.csrfSecret),
        preferences: toPreferencesDto(prefs),
      };
    });
  }

  async login(dto: LoginDto, res: Response): Promise<AuthSessionPayload> {
    const ds = this.ds();
    const users = ds.getRepository(UserEntity);
    const user = await users.findOne({
      where: { email: dto.email.toLowerCase() },
    });
    if (!user) {
      throw AppException.unauthorized('Invalid email or password');
    }
    const ok = await argon2.verify(user.passwordHash, dto.password);
    if (!ok) {
      throw AppException.unauthorized('Invalid email or password');
    }
    const prefs = await ds.getRepository(UserPreferencesEntity).findOne({
      where: { userId: user.id },
    });
    if (!prefs) {
      throw AppException.notFound('Preferences missing');
    }
    const session = await this.createSession(ds.manager, user.id);
    setSessionCookie(res, session.id);
    return {
      user: toUserDto(user),
      csrfToken: issueCsrfToken(session.csrfSecret),
      preferences: toPreferencesDto(prefs),
    };
  }

  async logout(sessionId: string, res: Response): Promise<void> {
    const ds = this.ds();
    await ds.getRepository(SessionEntity).delete({ id: sessionId });
    clearSessionCookie(res);
  }

  async me(userId: string): Promise<{
    user: ReturnType<typeof toUserDto>;
    preferences: ReturnType<typeof toPreferencesDto>;
  }> {
    const ds = this.ds();
    const user = await ds.getRepository(UserEntity).findOne({ where: { id: userId } });
    if (!user) throw AppException.unauthorized();
    const prefs = await ds.getRepository(UserPreferencesEntity).findOne({
      where: { userId },
    });
    if (!prefs) throw AppException.notFound('Preferences missing');
    return { user: toUserDto(user), preferences: toPreferencesDto(prefs) };
  }

  async reauthenticate(
    userId: string,
    dto: ReauthenticateDto,
  ): Promise<{ reauthToken: string; expiresAt: string }> {
    const ds = this.ds();
    const user = await ds.getRepository(UserEntity).findOne({ where: { id: userId } });
    if (!user || user.email.toLowerCase() !== dto.email.toLowerCase()) {
      throw AppException.unauthorized('Reauthentication failed');
    }
    const ok = await argon2.verify(user.passwordHash, dto.password);
    if (!ok) throw AppException.unauthorized('Reauthentication failed');
    const token = randomBytes(32).toString('hex');
    const expiresAt = Date.now() + REAUTH_TTL_MS;
    this.reauthStore.set(token, { userId, expiresAt });
    return { reauthToken: token, expiresAt: new Date(expiresAt).toISOString() };
  }

  consumeReauthToken(token: string, userId: string): boolean {
    const entry = this.reauthStore.get(token);
    if (!entry) return false;
    this.reauthStore.delete(token);
    if (entry.userId !== userId) return false;
    if (Date.now() > entry.expiresAt) return false;
    return true;
  }

  async requestPasswordReset(dto: PasswordResetRequestDto): Promise<{ ok: true }> {
    const ds = this.ds();
    const user = await ds.getRepository(UserEntity).findOne({
      where: { email: dto.email.toLowerCase() },
    });
    if (user) {
      const raw = randomBytes(32).toString('hex');
      const tokenHash = hashToken(raw);
      const entity = ds.getRepository(AuthTokenEntity).create({
        userId: user.id,
        purpose: AuthTokenPurpose.PasswordReset,
        tokenHash,
        expiresAt: new Date(Date.now() + PASSWORD_RESET_TTL_MS),
        targetEmail: null,
      });
      await ds.getRepository(AuthTokenEntity).save(entity);
      const base = process.env.APP_PUBLIC_URL ?? 'http://localhost:5173';
      await this.mailer.send({
        to: user.email,
        subject: 'Password reset',
        text: `Reset your password: ${base}/reset-password?token=${raw}`,
      });
    }
    return { ok: true };
  }

  async confirmPasswordReset(dto: PasswordResetConfirmDto): Promise<void> {
    if (!isPasswordLengthValid(dto.newPassword)) {
      throw AppException.validation('Password must be at least 15 characters');
    }
    const ds = this.ds();
    const tokenHash = hashToken(dto.token);
    const tokenRepo = ds.getRepository(AuthTokenEntity);
    const token = await tokenRepo.findOne({
      where: {
        tokenHash,
        purpose: AuthTokenPurpose.PasswordReset,
      },
    });
    if (!token || token.consumedAt || token.expiresAt.getTime() < Date.now()) {
      throw AppException.validation('Invalid or expired reset token');
    }
    const passwordHash = await argon2.hash(dto.newPassword, {
      type: argon2.argon2id,
    });
    await ds.transaction(async (manager) => {
      await manager.update(UserEntity, { id: token.userId }, { passwordHash });
      token.consumedAt = new Date();
      await manager.save(token);
      await manager.delete(SessionEntity, { userId: token.userId });
    });
  }

  async requestEmailChange(
    userId: string,
    dto: EmailChangeRequestDto,
  ): Promise<{ ok: true }> {
    const ds = this.ds();
    const taken = await ds.getRepository(UserEntity).findOne({
      where: { email: dto.newEmail.toLowerCase() },
    });
    if (taken) {
      // Still generic success to avoid enumeration of other accounts mid-flow
      return { ok: true };
    }
    const raw = randomBytes(32).toString('hex');
    const entity = ds.getRepository(AuthTokenEntity).create({
      userId,
      purpose: AuthTokenPurpose.EmailChange,
      tokenHash: hashToken(raw),
      expiresAt: new Date(Date.now() + EMAIL_CHANGE_TTL_MS),
      targetEmail: dto.newEmail.toLowerCase(),
    });
    await ds.getRepository(AuthTokenEntity).save(entity);
    const user = await ds.getRepository(UserEntity).findOne({ where: { id: userId } });
    const base = process.env.APP_PUBLIC_URL ?? 'http://localhost:5173';
    await this.mailer.send({
      to: dto.newEmail.toLowerCase(),
      subject: 'Confirm email change',
      text: `Confirm email change: ${base}/confirm-email?token=${raw}`,
    });
    void user;
    return { ok: true };
  }

  async confirmEmailChange(dto: EmailChangeConfirmDto): Promise<ReturnType<typeof toUserDto>> {
    const ds = this.ds();
    const token = await ds.getRepository(AuthTokenEntity).findOne({
      where: {
        tokenHash: hashToken(dto.token),
        purpose: AuthTokenPurpose.EmailChange,
      },
    });
    if (
      !token ||
      token.consumedAt ||
      token.expiresAt.getTime() < Date.now() ||
      !token.targetEmail
    ) {
      throw AppException.validation('Invalid or expired email-change token');
    }
    return ds.transaction(async (manager) => {
      const user = await manager.findOne(UserEntity, {
        where: { id: token.userId },
      });
      if (!user) throw AppException.notFound();
      user.email = token.targetEmail!;
      user.version += 1;
      await manager.save(user);
      token.consumedAt = new Date();
      await manager.save(token);
      return toUserDto(user);
    });
  }

  private async createSession(
    manager: EntityManager,
    userId: string,
  ): Promise<SessionEntity> {
    const session = manager.create(SessionEntity, {
      userId,
      lastActivityAt: new Date(),
      csrfSecret: randomBytes(32).toString('hex'),
      metadata: null,
    });
    return manager.save(session);
  }
}

function hashToken(raw: string): string {
  return createHash('sha256').update(raw).digest('hex');
}
