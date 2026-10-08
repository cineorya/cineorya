import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';

export class RegisterDto {
  @IsEmail()
  email: string;

  @IsString()
  @MinLength(3)
  username: string;

  // bcrypt silently truncates anything beyond 72 bytes.
  @IsString()
  @MinLength(8)
  @MaxLength(72)
  password: string;
}
