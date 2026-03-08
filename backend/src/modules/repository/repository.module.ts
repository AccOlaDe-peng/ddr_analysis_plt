import { Module } from '@nestjs/common';
import { GitService } from './git.service';
import { RepositoryService } from './repository.service';

@Module({
  providers: [GitService, RepositoryService],
  exports: [RepositoryService, GitService],
})
export class RepositoryModule {}
