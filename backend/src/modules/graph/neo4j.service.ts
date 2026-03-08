import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import neo4j, { Driver, Session, QueryResult } from 'neo4j-driver';

@Injectable()
export class Neo4jService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(Neo4jService.name);
  private driver: Driver;

  constructor(private readonly config: ConfigService) {}

  async onModuleInit() {
    const uri = this.config.get<string>('NEO4J_URI', 'bolt://localhost:7687');
    const user = this.config.get<string>('NEO4J_USERNAME', 'neo4j');
    const pass = this.config.get<string>('NEO4J_PASSWORD', 'password123');

    this.driver = neo4j.driver(uri, neo4j.auth.basic(user, pass));
    try {
      await this.driver.verifyConnectivity();
      this.logger.log('Neo4j connected');
    } catch (err) {
      this.logger.warn(`Neo4j connection failed: ${err.message}. Graph features disabled.`);
    }
  }

  async onModuleDestroy() {
    await this.driver?.close();
  }

  getSession(): Session {
    return this.driver.session();
  }

  async run(cypher: string, params: Record<string, any> = {}): Promise<QueryResult> {
    const session = this.getSession();
    try {
      return await session.run(cypher, params);
    } finally {
      await session.close();
    }
  }

  /** 清空项目相关节点和关系 */
  async clearProject(projectId: string): Promise<void> {
    await this.run(
      'MATCH (n {projectId: $projectId}) DETACH DELETE n',
      { projectId },
    );
  }

  /** Merge 节点 */
  async mergeNode(
    label: string,
    id: string,
    projectId: string,
    props: Record<string, any> = {},
  ): Promise<void> {
    const cypher = `
      MERGE (n:${label} {id: $id, projectId: $projectId})
      SET n += $props, n.updatedAt = timestamp()
    `;
    await this.run(cypher, { id, projectId, props: { ...props, name: id } });
  }

  /** Merge 关系 */
  async mergeRelation(
    fromId: string,
    relType: string,
    toId: string,
    projectId: string,
    props: Record<string, any> = {},
  ): Promise<void> {
    const cypher = `
      MATCH (a {id: $fromId, projectId: $projectId})
      MATCH (b {id: $toId, projectId: $projectId})
      MERGE (a)-[r:${relType}]->(b)
      SET r += $props
    `;
    await this.run(cypher, { fromId, toId, projectId, props });
  }

  isConnected(): boolean {
    return !!this.driver;
  }
}
