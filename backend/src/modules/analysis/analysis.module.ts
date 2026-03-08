import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AnalysisController } from './analysis.controller';
import { AnalysisService } from './analysis.service';
import { DocService } from './doc.service';
import { Analysis } from './entities/analysis.entity';
import { ProjectModule } from '../project/project.module';
import { RepositoryModule } from '../repository/repository.module';
import { AiModule } from '../ai/ai.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([Analysis]),
    ProjectModule,
    RepositoryModule,
    AiModule,
  ],
  controllers: [AnalysisController],
  providers: [AnalysisService, DocService],
  exports: [AnalysisService],
})
export class AnalysisModule {}
