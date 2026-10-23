import { IsString, MaxLength, MinLength } from 'class-validator';

export class ChangePasswordDto {
  @IsString()
  currentPassword: string;

  // bcrypt silently truncates anything beyond 72 bytes.
  @IsString()
  @MinLength(8)
  @MaxLength(72)
  newPassword: string;
}
