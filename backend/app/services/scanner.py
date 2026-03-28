"""
代码扫描服务
"""
import os
import fnmatch
from pathlib import Path
from typing import List, Dict, Optional
from dataclasses import dataclass
import aiofiles
import logging

logger = logging.getLogger(__name__)


@dataclass
class FileInfo:
    path: str
    relative_path: str
    size: int
    language: str
    content: Optional[str] = None


# 语言映射
LANGUAGE_MAP = {
    ".java": "java",
    ".py": "python",
    ".ts": "typescript",
    ".tsx": "typescript",
    ".js": "javascript",
    ".jsx": "javascript",
    ".sql": "sql",
    ".xml": "xml",
    ".json": "json",
    ".yaml": "yaml",
    ".yml": "yaml",
    ".go": "go",
    ".rs": "rust",
    ".kt": "kotlin",
    ".scala": "scala",
}


class CodeScanner:
    """代码扫描器"""

    def __init__(
        self,
        project_path: str,
        include_patterns: Optional[List[str]] = None,
        exclude_patterns: Optional[List[str]] = None,
        max_file_size: int = 1024 * 1024,  # 1MB
    ):
        self.project_path = Path(project_path).resolve()
        self.include_patterns = include_patterns or ["**/*.java", "**/*.sql", "**/*.xml"]
        self.exclude_patterns = exclude_patterns or [
            "**/target/**",
            "**/node_modules/**",
            "**/.git/**",
            "**/build/**",
            "**/dist/**",
            "**/test/**",
            "**/tests/**",
        ]
        self.max_file_size = max_file_size

    async def scan(self) -> List[FileInfo]:
        """扫描项目目录，返回符合条件的文件列表"""
        files = []

        for root, dirs, filenames in os.walk(self.project_path):
            # 排除目录
            dirs[:] = [d for d in dirs if not self._should_exclude_dir(d)]

            for filename in filenames:
                file_path = Path(root) / filename
                relative_path = file_path.relative_to(self.project_path)

                if self._should_include_file(str(relative_path)):
                    try:
                        stat = file_path.stat()
                        if stat.st_size <= self.max_file_size:
                            file_info = FileInfo(
                                path=str(file_path),
                                relative_path=str(relative_path),
                                size=stat.st_size,
                                language=self._get_language(filename),
                            )
                            files.append(file_info)
                    except Exception as e:
                        logger.warning(f"Failed to scan file {file_path}: {e}")

        logger.info(f"Scanned {len(files)} files from {self.project_path}")
        return files

    async def read_file_content(self, file_info: FileInfo) -> str:
        """异步读取文件内容"""
        try:
            async with aiofiles.open(file_info.path, "r", encoding="utf-8") as f:
                content = await f.read()
                file_info.content = content
                return content
        except UnicodeDecodeError:
            logger.warning(f"Failed to decode file {file_info.path}")
            return ""
        except Exception as e:
            logger.error(f"Failed to read file {file_info.path}: {e}")
            return ""

    async def read_files_batch(
        self,
        files: List[FileInfo],
        max_total_size: int = 10 * 1024 * 1024,  # 10MB
    ) -> List[Dict[str, str]]:
        """批量读取文件内容，控制总大小"""
        result = []
        total_size = 0

        for file_info in files:
            if total_size + file_info.size > max_total_size:
                break

            content = await self.read_file_content(file_info)
            if content:
                result.append({
                    "path": file_info.relative_path,
                    "content": content,
                    "language": file_info.language,
                })
                total_size += file_info.size

        return result

    def _should_include_file(self, relative_path: str) -> bool:
        """判断文件是否应该被包含"""
        # 先检查排除规则
        for pattern in self.exclude_patterns:
            if fnmatch.fnmatch(relative_path, pattern):
                return False

        # 再检查包含规则
        for pattern in self.include_patterns:
            if fnmatch.fnmatch(relative_path, pattern):
                return True

        return False

    def _should_exclude_dir(self, dir_name: str) -> bool:
        """判断目录是否应该被排除"""
        exclude_dirs = {
            "target", "node_modules", ".git", "build", "dist",
            "__pycache__", ".idea", ".vscode", "venv", ".venv"
        }
        return dir_name in exclude_dirs

    def _get_language(self, filename: str) -> str:
        """根据文件扩展名获取语言"""
        ext = Path(filename).suffix.lower()
        return LANGUAGE_MAP.get(ext, "unknown")

    def chunk_files(
        self,
        files: List[FileInfo],
        chunk_size: int = 50,
    ) -> List[List[FileInfo]]:
        """将文件列表分块"""
        chunks = []
        for i in range(0, len(files), chunk_size):
            chunks.append(files[i:i + chunk_size])
        return chunks
