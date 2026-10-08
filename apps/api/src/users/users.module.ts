import { Module } from '@nestjs/common';
import { MovieCatalogModule } from '../movies/movie-catalog.module';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';

@Module({
  imports: [MovieCatalogModule],
  controllers: [UsersController],
  providers: [UsersService],
})
export class UsersModule {}
