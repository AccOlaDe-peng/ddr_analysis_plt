import { Injectable } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bull';

@Injectable()
export class QueueService {
  constructor(
    @InjectQueue('analysis-queue') private readonly analysisQueue: Queue,
  ) {}

  async addAnalysisJob(projectId: string): Promise<void> {
    await this.analysisQueue.add(
      'start-analysis',
      { projectId },
      {
        attempts: 3,
        backoff: { type: 'exponential', delay: 5000 },
        removeOnComplete: true,
      },
    );
  }
}
