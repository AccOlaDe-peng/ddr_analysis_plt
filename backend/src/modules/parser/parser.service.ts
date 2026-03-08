import { Injectable, Logger } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import { AstParser, ParsedFile } from './ast-parser';

export interface ProjectStructure {
  files: ParsedFile[];
  summary: {
    totalFiles: number;
    totalClasses: number;
    totalFunctions: number;
    totalApiRoutes: number;   // Phase 2
    filesByType: Record<string, number>;
  };
}

@Injectable()
export class ParserService {
  private readonly logger = new Logger(ParserService.name);
  private readonly astParser = new AstParser();

  async parseProject(projectPath: string): Promise<ProjectStructure> {
    this.logger.log(`Parsing project at ${projectPath}`);

    const tsFiles = this.collectFiles(projectPath, ['.ts', '.tsx']);
    const parsedFiles: ParsedFile[] = [];

    for (const filePath of tsFiles) {
      try {
        const parsed = this.astParser.parseFile(filePath);
        parsedFiles.push(parsed);
      } catch (err) {
        this.logger.warn(`Failed to parse ${filePath}: ${err.message}`);
      }
    }

    const allFiles = this.collectFiles(projectPath, [
      '.ts', '.tsx', '.js', '.jsx', '.vue', '.py', '.java', '.go',
    ]);
    const filesByType: Record<string, number> = {};
    allFiles.forEach((f) => {
      const ext = path.extname(f);
      filesByType[ext] = (filesByType[ext] || 0) + 1;
    });

    return {
      files: parsedFiles,
      summary: {
        totalFiles: parsedFiles.length,
        totalClasses: parsedFiles.reduce((s, f) => s + f.classes.length, 0),
        totalFunctions: parsedFiles.reduce((s, f) => s + f.functions.length, 0),
        totalApiRoutes: parsedFiles.reduce((s, f) => s + (f.apiRoutes?.length || 0), 0),
        filesByType,
      },
    };
  }

  private collectFiles(dir: string, extensions: string[]): string[] {
    const results: string[] = [];
    const ignore = new Set([
      'node_modules', '.git', 'dist', '.next', 'coverage', 'build', '.nuxt',
    ]);

    const walk = (current: string) => {
      if (!fs.existsSync(current)) return;
      const entries = fs.readdirSync(current, { withFileTypes: true });
      for (const entry of entries) {
        if (ignore.has(entry.name)) continue;
        const full = path.join(current, entry.name);
        if (entry.isDirectory()) {
          walk(full);
        } else if (extensions.includes(path.extname(entry.name))) {
          results.push(full);
        }
      }
    };

    walk(dir);
    return results;
  }

  generateTextSummary(structure: ProjectStructure): string {
    const lines: string[] = [];
    lines.push(`项目概览:`);
    lines.push(`  总文件数: ${structure.summary.totalFiles}`);
    lines.push(`  总类数: ${structure.summary.totalClasses}`);
    lines.push(`  总函数数: ${structure.summary.totalFunctions}`);
    lines.push(`  API路由数: ${structure.summary.totalApiRoutes}`);

    const typeStr = Object.entries(structure.summary.filesByType)
      .map(([ext, count]) => `${ext}:${count}`)
      .join(', ');
    if (typeStr) lines.push(`  文件类型: ${typeStr}`);

    lines.push(`\n主要模块:`);
    for (const file of structure.files) {
      if (file.classes.length === 0 && file.functions.length === 0) continue;
      const rel = file.filePath.replace(/\\/g, '/').split('/').slice(-3).join('/');
      lines.push(`\n[${rel}]`);
      for (const c of file.classes) {
        const dec = c.decorators.length ? `@${c.decorators[0]} ` : '';
        lines.push(`  ${dec}class ${c.name}`);
        if (c.methods.length > 0) {
          lines.push(`    methods: ${c.methods.join(', ')}`);
        }
      }
      for (const f of file.functions) {
        lines.push(
          `  ${f.isExported ? 'export ' : ''}function ${f.name}(${f.parameters.join(', ')})`,
        );
      }
      const externalDeps = file.imports
        .filter((i) => !i.from.startsWith('.'))
        .map((i) => i.from);
      if (externalDeps.length > 0) {
        lines.push(`  deps: ${[...new Set(externalDeps)].join(', ')}`);
      }
    }

    return lines.join('\n');
  }
}
