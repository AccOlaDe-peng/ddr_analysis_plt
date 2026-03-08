import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bull';
import { QueueService } from './queue.service';
import { AnalysisWorker } from '../../workers/analysis.worker';
import { AnalysisModule } from '../analysis/analysis.module';

@Module({
  imports: [
    BullModule.registerQueue({ name: 'analysis-queue' }),
    AnalysisModule,
  ],
  providers: [QueueService, AnalysisWorker],
  exports: [QueueService],
})
export class TaskModule {}
