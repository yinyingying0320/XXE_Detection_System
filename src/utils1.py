import json
import datetime
import hashlib
import os
from typing import Any, Dict, Tuple
import logging
from logging.handlers import RotatingFileHandler


def setup_logging(log_file: str = 'app.log'):
    """设置日志配置"""
    logger = logging.getLogger()
    logger.setLevel(logging.INFO)

    # 文件处理器
    file_handler = RotatingFileHandler(
        log_file, maxBytes=1024 * 1024, backupCount=5
    )
    file_handler.setLevel(logging.INFO)

    # 控制台处理器
    console_handler = logging.StreamHandler()
    console_handler.setLevel(logging.INFO)

    # 格式化器
    formatter = logging.Formatter(
        '%(asctime)s - %(name)s - %(levelname)s - %(message)s'
    )
    file_handler.setFormatter(formatter)
    console_handler.setFormatter(formatter)

    logger.addHandler(file_handler)
    logger.addHandler(console_handler)


def json_serializer(obj: Any) -> Any:
    """JSON序列化器，处理特殊类型"""
    if isinstance(obj, (datetime.datetime, datetime.date)):
        return obj.isoformat()
    elif isinstance(obj, bytes):
        return obj.decode('utf-8', errors='ignore')
    raise TypeError(f"Object of type {type(obj)} is not JSON serializable")


def save_to_json(data: Any, filename: str) -> bool:
    """保存数据到JSON文件"""
    try:
        with open(filename, 'w', encoding='utf-8') as f:
            json.dump(data, f, ensure_ascii=False, indent=2, default=json_serializer)
        return True
    except Exception as e:
        logging.error(f"保存JSON文件失败: {str(e)}")
        return False


def load_from_json(filename: str) -> Any:
    """从JSON文件加载数据"""
    try:
        with open(filename, 'r', encoding='utf-8') as f:
            return json.load(f)
    except Exception as e:
        logging.error(f"加载JSON文件失败: {str(e)}")
        return None


def calculate_md5(content: str) -> str:
    """计算内容的MD5哈希值"""
    return hashlib.md5(content.encode('utf-8')).hexdigest()


def format_detection_result(result: Dict) -> Dict:
    """格式化检测结果"""
    formatted = result.copy()

    # 格式化置信度为百分比
    if 'confidence' in formatted:
        formatted['confidence_percent'] = f"{formatted['confidence'] * 100:.2f}%"

    # 添加严重程度标签
    if formatted.get('is_vulnerable', False):
        formatted['severity_label'] = '高危' if formatted['confidence'] > 0.8 else '中危'
    else:
        formatted['severity_label'] = '安全'

    return formatted


def create_directory_if_not_exists(directory: str):
    """如果目录不存在则创建"""
    if not os.path.exists(directory):
        os.makedirs(directory)
        logging.info(f"创建目录: {directory}")


def get_file_size(file_path: str) -> int:
    """获取文件大小（字节）"""
    try:
        return os.path.getsize(file_path)
    except OSError:
        return 0


def validate_xml_syntax(xml_content: str) -> Tuple[bool, str]:
    """验证XML语法"""
    try:
        from xml.etree import ElementTree
        ElementTree.fromstring(xml_content)
        return True, "XML语法正确"
    except Exception as e:
        return False, f"XML语法错误: {str(e)}"