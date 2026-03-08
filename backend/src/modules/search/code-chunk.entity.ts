import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  Index,
} from 'typeorm';

/**
 * 代码分块实体 —— 存储代码片段及其向量嵌入
 * embedding 以 JSON 文本存储（float[]），后期可迁移到 pgvector
 */
@Entity('code_chunks')
@Index(['projectId'])
export class CodeChunk {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'project_id' })
  projectId: string;

  /** 文件路径（相对项目根） */
  @Column({ name: 'file_path' })
  filePath: string;

  /** 节点类型：file | class | function | interface */
  @Column({ name: 'chunk_type' })
  chunkType: string;

  /** 节点名称（类名/函数名/文件名） */
  @Column({ name: 'chunk_name' })
  chunkName: string;

  /** 实际代码文本内容 */
  @Column({ type: 'text' })
  content: string;

  /** 向量嵌入（JSON 序列化的 number[]），可为空（未嵌入时） */
  @Column({ type: 'text', nullable: true })
  embedding: string | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}
