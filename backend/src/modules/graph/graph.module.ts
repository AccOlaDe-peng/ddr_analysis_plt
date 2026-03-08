import { Module } from '@nestjs/common';
import { Neo4jService } from './neo4j.service';
import { GraphService } from './graph.service';
import { GraphController } from './graph.controller';
import { AiModule } from '../ai/ai.module';

@Module({
  imports: [AiModule],
  providers: [Neo4jService, GraphService],
  controllers: [GraphController],
  exports: [GraphService, Neo4jService],
})
export class GraphModule {}
