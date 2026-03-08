import { Injectable } from '@nestjs/common';
import { GitService } from './git.service';

@Injectable()
export class RepositoryService {
  constructor(private readonly gitService: GitService) {}

  async cloneProject(
    repoUrl: string,
    projectId: string,
    branch: string,
  ): Promise<string> {
    return this.gitService.cloneRepo(repoUrl, projectId, branch);
  }

  async cleanupProject(projectId: string): Promise<void> {
    return this.gitService.removeRepo(projectId);
  }
}
