import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BullModule } from '@nestjs/bull';
import { ProjectModule } from './modules/project/project.module';
import { RepositoryModule } from './modules/repository/repository.module';
import { ParserModule } from './modules/parser/parser.module';
import { AiModule } from './modules/ai/ai.module';
import { AnalysisModule } from './modules/analysis/analysis.module';
import { TaskModule } from './modules/task/task.module';
import { GraphModule } from './modules/graph/graph.module';
import { SearchModule } from './modules/search/search.module';
import databaseConfig from './config/database.config';
import redisConfig from './config/redis.config';
import aiConfig from './config/ai.config';
import neo4jConfig from './config/neo4j.config';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [databaseConfig, redisConfig, aiConfig, neo4jConfig],
      envFilePath: '.env',
    }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => config.get('database'),
    }),
    BullModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        redis: config.get('redis'),
      }),
    }),
    ProjectModule,
    RepositoryModule,
    ParserModule,
    AiModule,
    AnalysisModule,
    TaskModule,
    GraphModule,
    SearchModule,
  ],
})
export class AppModule {}
