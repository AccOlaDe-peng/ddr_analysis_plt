import { registerAs } from '@nestjs/config';

export default registerAs('ai', () => ({
  provider: process.env.AI_PROVIDER || 'minimax',
  minimax: {
    apiKey: process.env.MINIMAX_API_KEY,
    apiUrl: process.env.MINIMAX_API_URL || 'https://api.minimaxi.chat/v1/text/chatcompletion_v2',
    model: process.env.MINIMAX_MODEL || 'MiniMax-Text-01',
  },
}));
