import re
import pandas as pd
from bs4 import BeautifulSoup
import html
from typing import List, Dict, Any
import logging

logger = logging.getLogger(__name__)


class DataCleaner:
    """数据清洗器"""

    def __init__(self):
        self.cleaning_steps = [
            'remove_comments',
            'normalize_whitespace',
            'escape_special_chars',
            'validate_xml_structure'
        ]

    def clean_xml_data(self, xml_content: str) -> str:
        """清洗XML数据"""
        try:
            cleaned_content = xml_content

            for step in self.cleaning_steps:
                cleaner_method = getattr(self, step)
                cleaned_content = cleaner_method(cleaned_content)

            return cleaned_content

        except Exception as e:
            logger.error(f"数据清洗失败: {str(e)}")
            return xml_content

    def remove_comments(self, xml_content: str) -> str:
        """移除XML注释"""
        return re.sub(r'<!--.*?-->', '', xml_content, flags=re.DOTALL)

    def normalize_whitespace(self, xml_content: str) -> str:
        """规范化空白字符"""
        # 替换多个空白字符为单个空格
        xml_content = re.sub(r'\s+', ' ', xml_content)
        # 移除标签周围的空格
        xml_content = re.sub(r'>\s+<', '><', xml_content)
        return xml_content.strip()

    def escape_special_chars(self, xml_content: str) -> str:
        """转义特殊字符"""
        return html.escape(xml_content)

    def validate_xml_structure(self, xml_content: str) -> str:
        """验证XML结构"""
        try:
            # 尝试解析XML来验证结构
            soup = BeautifulSoup(xml_content, 'xml')
            return str(soup)
        except Exception:
            # 如果解析失败，返回原始内容
            return xml_content

    def batch_clean(self, xml_contents: List[str]) -> List[str]:
        """批量清洗数据"""
        return [self.clean_xml_data(content) for content in xml_contents]

    def extract_xml_features(self, xml_content: str) -> Dict[str, Any]:
        """提取XML特征"""
        features = {}

        # 基本特征
        features['length'] = len(xml_content)
        features['line_count'] = xml_content.count('\n') + 1

        # 结构特征
        features['doctype_count'] = xml_content.count('<!DOCTYPE')
        features['entity_count'] = xml_content.count('<!ENTITY')
        features['element_count'] = xml_content.count('</')

        # 安全特征
        features['external_ref_count'] = xml_content.count('SYSTEM')
        features['public_ref_count'] = xml_content.count('PUBLIC')
        features['parameter_entity_count'] = xml_content.count('%')

        # 协议特征
        protocols = ['file://', 'http://', 'ftp://', 'php://', 'expect://']
        for protocol in protocols:
            features[f'{protocol}_count'] = xml_content.count(protocol)

        return features