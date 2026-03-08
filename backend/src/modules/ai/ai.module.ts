import { Module } from '@nestjs/common';
import { AiService } from './ai.service';
import { PromptService } from './prompt.service';
import { MinimaxProvider } from './providers/minimax.provider';

@Module({
  providers: [AiService, PromptService, MinimaxProvider],
  exports: [AiService],
})
export class AiModule {}
