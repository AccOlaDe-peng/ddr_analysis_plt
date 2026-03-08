import { registerAs } from '@nestjs/config';
import { Project } from '../modules/project/entities/project.entity';
import { Analysis } from '../modules/analysis/entities/analysis.entity';
import { CodeChunk } from '../modules/search/code-chunk.entity';

export default registerAs('database', () => ({
  type: 'postgres',
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT, 10) || 5432,
  username: process.env.DB_USERNAME || 'postgres',
  password: process.env.DB_PASSWORD || 'postgres',
  database: process.env.DB_NAME || 'ai_code_graph',
  entities: [Project, Analysis, CodeChunk],
  synchronize: process.env.NODE_ENV !== 'production',
  logging: process.env.NODE_ENV === 'development',
}));
