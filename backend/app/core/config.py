"""
应用配置
"""
from pydantic_settings import BaseSettings
from typing import Optional
from functools import lru_cache


class Settings(BaseSettings):
    # 应用配置
    app_name: str = "Code Lineage Analyzer"
    app_version: str = "1.0.0"
    debug: bool = True

    # API配置
    api_host: str = "0.0.0.0"
    api_port: int = 8000

    # 数据库配置
    database_url: str = "postgresql://postgres:postgres@localhost:5432/lineage_db"

    # Redis配置
    redis_url: Optional[str] = "redis://localhost:6379/0"

    # Claude API配置
    anthropic_api_key: str = ""

    # 文件存储
    upload_dir: str = "./uploads"
    max_file_size: int = 100  # MB

    # 分析配置
    max_tokens_per_request: int = 100000
    analysis_chunk_size: int = 50

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"


@lru_cache()
def get_settings() -> Settings:
    return Settings()
