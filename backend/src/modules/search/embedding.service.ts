import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';

@Injectable()
export class EmbeddingService {
  private readonly logger = new Logger(EmbeddingService.name);
  private readonly apiKey: string;
  private readonly embeddingUrl: string;
  private readonly embeddingModel: string;

  constructor(private readonly config: ConfigService) {
    this.apiKey = this.config.get<string>('MINIMAX_API_KEY', '');
    // MiniMax Embedding API
    this.embeddingUrl = this.config.get<string>(
      'MINIMAX_EMBEDDING_URL',
      'https://api.minimaxi.chat/v1/embeddings',
    );
    this.embeddingModel = this.config.get<string>(
      'MINIMAX_EMBEDDING_MODEL',
      'embo-01',
    );
  }

  /**
   * 生成单段文本的向量嵌入
   * 失败时返回 null（降级为关键词搜索）
   */
  async embed(text: string): Promise<number[] | null> {
    if (!this.apiKey) return null;
    try {
      const resp = await axios.post(
        this.embeddingUrl,
        { model: this.embeddingModel, input: [text], type: 'query' },
        {
          headers: { Authorization: `Bearer ${this.apiKey}`, 'Content-Type': 'application/json' },
          timeout: 30000,
        },
      );
      return resp.data?.data?.[0]?.embedding ?? null;
    } catch (err) {
      this.logger.warn(`Embedding failed: ${err.message}`);
      return null;
    }
  }

  /**
   * 批量嵌入（每批最多 20 条，避免超时）
   */
  async embedBatch(texts: string[]): Promise<(number[] | null)[]> {
    const BATCH = 20;
    const results: (number[] | null)[] = [];
    for (let i = 0; i < texts.length; i += BATCH) {
      const slice = texts.slice(i, i + BATCH);
      const batchResults = await Promise.all(slice.map((t) => this.embed(t)));
      results.push(...batchResults);
    }
    return results;
  }

  /** 余弦相似度 */
  cosineSimilarity(a: number[], b: number[]): number {
    if (a.length !== b.length) return 0;
    let dot = 0, normA = 0, normB = 0;
    for (let i = 0; i < a.length; i++) {
      dot += a[i] * b[i];
      normA += a[i] * a[i];
      normB += b[i] * b[i];
    }
    const denom = Math.sqrt(normA) * Math.sqrt(normB);
    return denom === 0 ? 0 : dot / denom;
  }
}
