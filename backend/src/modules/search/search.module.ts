import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CodeChunk } from './code-chunk.entity';
import { EmbeddingService } from './embedding.service';
import { SearchService } from './search.service';
import { SearchController } from './search.controller';
import { AiModule } from '../ai/ai.module';
import { GraphModule } from '../graph/graph.module';

@Module({
  imports: [TypeOrmModule.forFeature([CodeChunk]), AiModule, GraphModule],
  providers: [EmbeddingService, SearchService],
  controllers: [SearchController],
  exports: [SearchService],
})
export class SearchModule {}
