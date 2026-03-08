import { Processor, Process } from '@nestjs/bull';
import { Logger } from '@nestjs/common';
import { Job } from 'bull';
import { AnalysisService } from '../modules/analysis/analysis.service';

@Processor('analysis-queue')
export class AnalysisWorker {
  private readonly logger = new Logger(AnalysisWorker.name);

  constructor(private readonly analysisService: AnalysisService) {}

  @Process('start-analysis')
  async handle(job: Job<{ projectId: string }>) {
    this.logger.log(`Processing job for project ${job.data.projectId}`);
    await this.analysisService.startAnalysis(job.data.projectId);
  }
}
