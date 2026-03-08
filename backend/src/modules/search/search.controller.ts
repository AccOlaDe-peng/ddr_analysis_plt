import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { IsNotEmpty, IsString } from 'class-validator';
import { SearchService } from './search.service';

class SearchDto {
  @IsString()
  @IsNotEmpty()
  question: string;
}

@Controller('projects/:projectId/search')
export class SearchController {
  constructor(private readonly searchService: SearchService) {}

  /** 代码问答 */
  @Post()
  search(
    @Param('projectId') projectId: string,
    @Body() dto: SearchDto,
  ) {
    return this.searchService.search(projectId, dto.question);
  }

  /** 获取索引统计（判断是否已建索引） */
  @Get('stats')
  stats(@Param('projectId') projectId: string) {
    return this.searchService.getIndexStats(projectId);
  }
}
