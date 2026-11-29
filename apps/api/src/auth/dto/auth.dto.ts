import {
  IsBoolean,
  IsEmail,
  IsInt,
  IsOptional,
  IsString,
  MinLength,
} from 'class-validator';

export class RegisterDto {
  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(15)
  password!: string;

  @IsString()
  displayName!: string;

  /** IANA time zone id (validated loosely as non-empty string). */
  @IsString()
  @MinLength(1)
  timeZone!: string;
}

export class LoginDto {
  @IsEmail()
  email!: string;

  @IsString()
  password!: string;
}

export class PasswordResetRequestDto {
  @IsEmail()
  email!: string;
}

export class PasswordResetConfirmDto {
  @IsString()
  token!: string;

  @IsString()
  @MinLength(15)
  newPassword!: string;
}

export class EmailChangeRequestDto {
  @IsEmail()
  newEmail!: string;
}

export class EmailChangeConfirmDto {
  @IsString()
  token!: string;
}

export class ReauthenticateDto {
  @IsEmail()
  email!: string;

  @IsString()
  password!: string;
}

export class DeleteAccountDto {
  @IsEmail()
  email!: string;

  @IsString()
  password!: string;

  @IsBoolean()
  confirm!: boolean;

  @IsString()
  reauthToken!: string;
}

export class UpdateProfileDto {
  @IsInt()
  version!: number;

  @IsString()
  displayName!: string;
}
