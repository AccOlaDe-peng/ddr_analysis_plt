import { IsString, IsNotEmpty, IsOptional } from 'class-validator';

export class CreateProjectDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsString()
  @IsNotEmpty()
  repoUrl: string;

  @IsString()
  @IsOptional()
  branch: string = 'main';

  @IsString()
  @IsOptional()
  description?: string;
}
