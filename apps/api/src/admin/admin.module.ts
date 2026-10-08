import { Module } from '@nestjs/common';
import { MovieCatalogModule } from '../movies/movie-catalog.module';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';
import { RolesGuard } from './guards/roles.guard';

@Module({
  imports: [MovieCatalogModule],
  controllers: [AdminController],
  providers: [AdminService, RolesGuard],
})
export class AdminModule {}
