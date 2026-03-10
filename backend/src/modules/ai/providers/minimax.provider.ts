import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';
import { IAiProvider, AiMessage, AiResponse } from './ai-provider.interface';

@Injectable()
export class MinimaxProvider implements IAiProvider {
  private readonly logger = new Logger(MinimaxProvider.name);
  private readonly apiKey: string;
  private readonly apiUrl: string;
  private readonly model: string;

  constructor(private readonly configService: ConfigService) {
    this.apiKey = this.configService.get<string>('MINIMAX_API_KEY', '');
    this.apiUrl = this.configService.get<string>(
      'MINIMAX_API_URL',
      'https://api.minimaxi.chat/v1/text/chatcompletion_v2',
    );
    this.model = this.configService.get<string>('MINIMAX_MODEL', 'MiniMax-Text-01');
  }

  getName(): string {
    return 'minimax';
  }

  private get isAnthropicFormat(): boolean {
    return this.apiUrl.includes('/anthropic');
  }

  async chat(messages: AiMessage[]): Promise<AiResponse> {
    this.logger.log(`MiniMax request: model=${this.model}, msgs=${messages.length}`);

    if (this.isAnthropicFormat) {
      return this.chatAnthropic(messages);
    }
    return this.chatOpenAI(messages);
  }

  private async chatOpenAI(messages: AiMessage[]): Promise<AiResponse> {
    const response = await axios.post(
      this.apiUrl,
      { model: this.model, messages, temperature: 0.1, max_tokens: 4096 },
      {
        headers: { Authorization: `Bearer ${this.apiKey}`, 'Content-Type': 'application/json' },
        timeout: 120000,
      },
    );

    // MiniMax API 可能返回 HTTP 200 但 base_resp 里包含错误
    const baseResp = response.data.base_resp;
    if (baseResp && baseResp.status_code !== 0) {
      throw new Error(`MiniMax API error: [${baseResp.status_code}] ${baseResp.status_msg}`);
    }

    const choices = response.data.choices;
    if (!choices || choices.length === 0) {
      throw new Error(`MiniMax API returned empty choices. Check your API key and model configuration.`);
    }

    const choice = choices[0];
    const content = choice?.message?.content;
    if (!content) {
      throw new Error(`MiniMax API returned empty content in choices[0].message.content`);
    }

    return {
      content,
      usage: {
        promptTokens: response.data.usage?.prompt_tokens || 0,
        completionTokens: response.data.usage?.completion_tokens || 0,
      },
    };
  }

  private async chatAnthropic(messages: AiMessage[]): Promise<AiResponse> {
    // 确保路径包含 /v1/messages
    const url = this.apiUrl.endsWith('/v1/messages')
      ? this.apiUrl
      : this.apiUrl.replace(/\/?$/, '/v1/messages');

    const response = await axios.post(
      url,
      { model: this.model, max_tokens: 4096, messages },
      {
        headers: {
          'x-api-key': this.apiKey,
          'anthropic-version': '2023-06-01',
          'Content-Type': 'application/json',
        },
        timeout: 120000,
      },
    );
    const block = response.data.content?.[0];
    return {
      content: block?.text || '',
      usage: {
        promptTokens: response.data.usage?.input_tokens || 0,
        completionTokens: response.data.usage?.output_tokens || 0,
      },
    };
  }
}
