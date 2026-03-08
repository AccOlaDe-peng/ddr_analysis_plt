import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from 'typeorm';

export enum AnalysisStatus {
  PENDING = 'pending',
  RUNNING = 'running',
  COMPLETED = 'completed',
  FAILED = 'failed',
}

@Entity('analyses')
export class Analysis {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'project_id' })
  projectId: string;

  @Column({
    type: 'enum',
    enum: AnalysisStatus,
    default: AnalysisStatus.PENDING,
  })
  status: AnalysisStatus;

  @Column({ name: 'architecture_diagram', type: 'text', nullable: true })
  architectureDiagram: string;

  @Column({ name: 'business_flow', type: 'text', nullable: true })
  businessFlow: string;

  @Column({ name: 'project_summary', type: 'text', nullable: true })
  projectSummary: string;

  /** Layer 1: 文件级 AI 摘要（JSON 数组） */
  @Column({ name: 'file_summaries', type: 'text', nullable: true })
  fileSummaries: string;

  /** Layer 2: 模块级 AI 摘要（JSON 数组） */
  @Column({ name: 'module_summaries', type: 'text', nullable: true })
  moduleSummaries: string;

  @Column({ name: 'error_message', type: 'text', nullable: true })
  errorMessage: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
