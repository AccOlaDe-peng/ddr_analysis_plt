"""
Claude AI 客户端
"""
from anthropic import Anthropic
from app.core.config import get_settings
from typing import List, Dict, Any, Optional
import json
import logging

logger = logging.getLogger(__name__)


class AIClient:
    """Claude AI 客户端封装"""

    def __init__(self):
        settings = get_settings()
        self.client = Anthropic(api_key=settings.anthropic_api_key)
        self.model = "claude-sonnet-4-6-20250514"
        self.max_tokens = 16000

    async def analyze_code_files(
        self,
        files: List[Dict[str, str]],
        language: str = "java"
    ) -> Dict[str, Any]:
        """
        分析代码文件，提取数据血缘关系

        Args:
            files: 文件列表，每个文件包含 path 和 content
            language: 代码语言

        Returns:
            包含 nodes 和 edges 的字典
        """
        prompt = self._build_analysis_prompt(files, language)

        try:
            response = self.client.messages.create(
                model=self.model,
                max_tokens=self.max_tokens,
                messages=[{"role": "user", "content": prompt}]
            )

            content = response.content[0].text
            return self._parse_response(content)

        except Exception as e:
            logger.error(f"AI analysis failed: {e}")
            raise

    def _build_analysis_prompt(
        self,
        files: List[Dict[str, str]],
        language: str
    ) -> str:
        """构建分析提示词"""

        files_text = ""
        for f in files:
            files_text += f"\n\n--- 文件: {f['path']} ---\n```\n{f['content']}\n```"

        return f"""
你是一个专业的代码分析专家。请分析以下 {language} 代码文件，提取数据血缘关系。

{files_text}

请仔细分析代码中的：
1. 数据库实体类（@Entity, @Table 注解）
2. 实体之间的关联关系（@OneToOne, @OneToMany, @ManyToOne, @ManyToMany）
3. 数据传输对象（DTO）与实体之间的映射关系
4. 数据库表结构定义（SQL文件中的CREATE TABLE, ALTER TABLE）
5. 数据流转关系（ETL脚本、数据导入导出）
6. API接口的数据输入输出关系
7. 配置文件中定义的数据依赖（如Flow、FlowNode等）

请以JSON格式输出分析结果：

```json
{{
  "nodes": [
    {{
      "id": "唯一标识符（建议使用类名或表名）",
      "type": "MODULE|ENTITY|TABLE|FIELD|DTO|API|FLOW|FUNCTION",
      "name": "显示名称",
      "fullName": "完整限定名（如包名.类名）",
      "module": "所属模块",
      "filePath": "源文件路径",
      "lineNumber": 代码行号,
      "properties": {{
        "description": "描述信息",
        "fields": ["字段列表"],
        "database": "数据库名",
        "tableName": "表名"
      }}
    }}
  ],
  "edges": [
    {{
      "source": "源节点ID",
      "target": "目标节点ID",
      "relationType": "ONE_TO_ONE|ONE_TO_MANY|MANY_TO_MANY|REFERENCE|FLOW|TRANSFORM",
      "relationField": "关联字段名",
      "confidence": 0.95,
      "properties": {{
        "description": "关系描述",
        "joinColumn": "外键列名"
      }}
    }}
  ],
  "summary": {{
    "totalNodes": 10,
    "totalEdges": 15,
    "modules": ["模块列表"],
    "keyEntities": ["核心实体列表"]
  }}
}}
```

注意：
1. 节点ID必须唯一且稳定，便于后续合并
2. 关系类型要准确
3. confidence 表示置信度，0-1之间
4. 只输出JSON，不要有其他内容
"""

    def _parse_response(self, content: str) -> Dict[str, Any]:
        """解析AI响应，提取JSON"""
        # 尝试从markdown代码块中提取
        if "```json" in content:
            start = content.find("```json") + 7
            end = content.find("```", start)
            content = content[start:end].strip()
        elif "```" in content:
            start = content.find("```") + 3
            end = content.find("```", start)
            content = content[start:end].strip()

        try:
            return json.loads(content)
        except json.JSONDecodeError as e:
            logger.error(f"Failed to parse AI response: {e}")
            return {"nodes": [], "edges": [], "error": str(e)}


# 单例
_ai_client: Optional[AIClient] = None


def get_ai_client() -> AIClient:
    """获取AI客户端单例"""
    global _ai_client
    if _ai_client is None:
        _ai_client = AIClient()
    return _ai_client
