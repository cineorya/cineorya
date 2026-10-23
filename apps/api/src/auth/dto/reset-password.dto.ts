import { IsString, MaxLength, MinLength } from 'class-validator';

export class ResetPasswordDto {
  @IsString()
  token: string;

  // bcrypt silently truncates anything beyond 72 bytes.
  @IsString()
  @MinLength(8)
  @MaxLength(72)
  newPassword: string;
}
