import { IsNotEmpty, IsString } from 'class-validator';

export class SearchUsersQueryDto {
  @IsString()
  @IsNotEmpty()
  query: string;
}
