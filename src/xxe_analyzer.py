import re
import xml.etree.ElementTree as ET
from typing import Dict, List, Any, Tuple
import logging

logger = logging.getLogger(__name__)


class XXEAnalyzer:
    """XXE漏洞分析器"""

    def __init__(self):
        self.xxe_patterns = [
            # 外部实体声明
            (r'<!ENTITY\s+\w+\s+SYSTEM\s+["\'](file|http|ftp|php)://', '高危', '外部实体声明'),
            (r'<!ENTITY\s+%\s+\w+\s+SYSTEM', '高危', '参数实体声明'),

            # DOCTYPE声明
            (r'<!DOCTYPE\s+[^>]+SYSTEM\s+["\'][^"\']*\.dtd["\']', '高危', '外部DTD引用'),
            (r'<!DOCTYPE\s+[^>]+PUBLIC', '中危', '公共DTD引用'),

            # 实体引用
            (r'&[^;]+;', '低危', '实体引用'),

            # 危险协议
            (r'file:///', '高危', '文件系统访问'),
            (r'php://', '高危', 'PHP包装器'),
            (r'expect://', '高危', '命令执行'),
            (r'ftp://', '中危', 'FTP访问'),
            (r'http://', '低危', 'HTTP访问'),

            # 编码绕过
            (r'<!\[CDATA\[', '中危', 'CDATA区块'),
            (r'%[0-9a-fA-F]{2}', '低危', 'URL编码'),
        ]

        self.repair_suggestions = {
            '外部实体声明': '禁用外部实体解析，设置XML解析器属性：feature_external_ges=False',
            '参数实体声明': '禁用参数实体，设置XML解析器属性：feature_external_pes=False',
            '外部DTD引用': '禁用外部DTD加载，使用本地DTD或白名单验证',
            '公共DTD引用': '验证DTD来源，使用可信的公共标识符',
            '实体引用': '限制实体扩展深度和数量',
            '文件系统访问': '禁止file://协议，使用安全的内容获取方式',
            'PHP包装器': '禁用PHP包装器，仅允许http/https协议',
            '命令执行': '完全禁用expect://协议',
            'FTP访问': '限制FTP访问，需要身份验证',
            'HTTP访问': '限制HTTP访问目标，使用白名单',
            'CDATA区块': '验证CDATA内容，防止注入',
            'URL编码': '解码后验证内容，防止编码绕过'
        }

    def analyze_xml(self, xml_content: str) -> Dict[str, Any]:
        """分析XML内容中的XXE漏洞"""
        try:
            vulnerabilities = []
            line_details = []

            lines = xml_content.split('\n')

            for line_num, line in enumerate(lines, 1):
                line_vulns = self._analyze_line(line, line_num)
                if line_vulns:
                    vulnerabilities.extend(line_vulns)
                    line_details.append({
                        'line_number': line_num,
                        'content': line.strip(),
                        'vulnerabilities': line_vulns
                    })

            severity_levels = [vuln['severity'] for vuln in vulnerabilities]
            overall_severity = self._calculate_overall_severity(severity_levels)

            return {
                'vulnerabilities_found': len(vulnerabilities),
                'overall_severity': overall_severity,
                'vulnerabilities': vulnerabilities,
                'line_details': line_details,
                'repair_suggestions': self._generate_repair_suggestions(vulnerabilities)
            }

        except Exception as e:
            logger.error(f"XML分析失败: {str(e)}")
            return {
                'vulnerabilities_found': 0,
                'overall_severity': '未知',
                'error': str(e)
            }

    def _analyze_line(self, line: str, line_num: int) -> List[Dict]:
        """分析单行代码"""
        vulnerabilities = []

        for pattern, severity, description in self.xxe_patterns:
            matches = re.finditer(pattern, line, re.IGNORECASE)
            for match in matches:
                start_pos = match.start()
                end_pos = match.end()

                vulnerability = {
                    'line_number': line_num,
                    'start_position': start_pos,
                    'end_position': end_pos,
                    'severity': severity,
                    'description': description,
                    'matched_text': match.group(),
                    'repair_suggestion': self.repair_suggestions.get(description, '请参考安全最佳实践')
                }
                vulnerabilities.append(vulnerability)

        return vulnerabilities

    def _calculate_overall_severity(self, severities: List[str]) -> str:
        """计算整体严重程度"""
        if not severities:
            return '安全'

        severity_weights = {'高危': 3, '中危': 2, '低危': 1}
        max_weight = max(severity_weights.values())

        for severity in ['高危', '中危', '低危']:
            if severity in severities:
                return severity

        return '安全'

    def _generate_repair_suggestions(self, vulnerabilities: List[Dict]) -> List[str]:
        """生成修复建议"""
        suggestions = set()

        for vuln in vulnerabilities:
            suggestion = vuln.get('repair_suggestion')
            if suggestion:
                suggestions.add(suggestion)

        return list(suggestions)

    def safe_parse_xml(self, xml_content: str) -> Tuple[bool, Any]:
        """安全地解析XML"""
        try:
            # 创建安全的XML解析器
            parser = ET.XMLParser()
            parser.entity = {}  # 禁用实体

            root = ET.fromstring(xml_content, parser=parser)
            return True, root

        except ET.ParseError as e:
            return False, str(e)
        except Exception as e:
            return False, str(e)