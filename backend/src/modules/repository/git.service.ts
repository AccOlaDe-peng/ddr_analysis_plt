import { Injectable, Logger } from '@nestjs/common';
import simpleGit, { SimpleGit } from 'simple-git';
import * as path from 'path';
import * as fs from 'fs';

@Injectable()
export class GitService {
  private readonly logger = new Logger(GitService.name);
  private readonly storagePath: string;

  constructor() {
    this.storagePath = process.env.REPO_STORAGE_PATH || '/tmp/repos';
    this.ensureStoragePath();
  }

  private ensureStoragePath() {
    if (!fs.existsSync(this.storagePath)) {
      fs.mkdirSync(this.storagePath, { recursive: true });
    }
  }

  async cloneRepo(
    repoUrl: string,
    projectId: string,
    branch: string = 'main',
  ): Promise<string> {
    const localPath = path.join(this.storagePath, projectId);

    if (fs.existsSync(localPath)) {
      this.logger.log(`Repo exists at ${localPath}, pulling latest`);
      const git: SimpleGit = simpleGit(localPath);
      await git.pull();
      return localPath;
    }

    this.logger.log(`Cloning ${repoUrl} branch=${branch} to ${localPath}`);
    const git: SimpleGit = simpleGit();
    await git.clone(repoUrl, localPath, ['--branch', branch, '--depth', '1']);
    return localPath;
  }

  async removeRepo(projectId: string): Promise<void> {
    const localPath = path.join(this.storagePath, projectId);
    if (fs.existsSync(localPath)) {
      fs.rmSync(localPath, { recursive: true, force: true });
      this.logger.log(`Removed repo at ${localPath}`);
    }
  }
}
