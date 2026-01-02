import json
import pandas as pd
import re
import xml.etree.ElementTree as ET
from collections import Counter


class DataCleaner:
    def __init__(self):
        self.dataset = []

    def load_data(self, normal_file="normal_traffic.json", malicious_file="malicious_traffic.json"):
        """加载正常和恶意数据"""
        try:
            with open(normal_file, 'r', encoding='utf-8') as f:
                normal_data = json.load(f)

            with open(malicious_file, 'r', encoding='utf-8') as f:
                malicious_data = json.load(f)

            print(f"✓ 数据加载完成: 正常样本 {len(normal_data)} 个, 恶意样本 {len(malicious_data)} 个")

            # 为正常数据添加标签
            for item in normal_data:
                if 'body' in item:  # 确保有XML内容
                    item['label'] = 0
                    self.dataset.append(item)

            # 为恶意数据添加标签
            for item in malicious_data:
                if 'body' in item:  # 确保有XML内容
                    item['label'] = 1
                    self.dataset.append(item)

            print(f"✓ 有效数据: {len(self.dataset)} 个样本")

        except FileNotFoundError as e:
            print(f"✗ 文件未找到: {e}")
            return False
        except json.JSONDecodeError as e:
            print(f"✗ JSON解析错误: {e}")
            return False

        return True

    def clean_xml_content(self, xml_string):
        """清理XML内容"""
        if not xml_string or not isinstance(xml_string, str):
            return ""

        try:
            # 移除多余的空白字符，但保留基本结构
            cleaned = re.sub(r'\s+', ' ', xml_string).strip()

            # 尝试解析XML，如果无效则返回原始内容
            try:
                # 对于包含特殊实体的XML，我们可能无法正常解析，所以忽略解析错误
                ET.fromstring(cleaned)
            except:
                pass  # 即使解析失败，我们也保留原始内容

            return cleaned
        except Exception as e:
            print(f"XML清理错误: {e}")
            return xml_string

    def extract_xml_features(self, xml_string):
        """从XML中提取基本特征"""
        features = {}
        try:
            xml_upper = xml_string.upper()

            features['has_doctype'] = 1 if '<!DOCTYPE' in xml_upper else 0
            features['has_entity'] = 1 if '<!ENTITY' in xml_upper else 0
            features['has_system'] = 1 if 'SYSTEM' in xml_upper else 0
            features['has_external'] = 1 if 'HTTP://' in xml_upper or 'FILE://' in xml_upper else 0
            features['length'] = len(xml_string)

            # 统计实体数量
            entity_count = len(re.findall(r'<!ENTITY', xml_upper))
            features['entity_count'] = entity_count

            # 统计SYSTEM实体数量
            system_entity_count = len(re.findall(r'<!ENTITY[^>]*SYSTEM', xml_upper))
            features['system_entity_count'] = system_entity_count

            # 检查是否有外部引用
            features['has_external_ref'] = 1 if re.search(r'SYSTEM\s*["\'][^"\']*://', xml_upper) else 0

            # 检查参数实体
            features['has_parameter_entity'] = 1 if '%' in xml_string and '<!ENTITY' in xml_upper else 0

        except Exception as e:
            print(f"特征提取错误: {e}")
            # 设置默认值
            features = {
                'has_doctype': 0, 'has_entity': 0, 'has_system': 0,
                'has_external': 0, 'length': 0, 'entity_count': 0,
                'system_entity_count': 0, 'has_external_ref': 0, 'has_parameter_entity': 0
            }

        return features

    def create_dataset(self, output_file="xxe_dataset.csv"):
        """创建最终数据集"""
        if not self.dataset:
            print("没有数据可处理")
            return None

        cleaned_data = []

        print("开始处理数据并提取特征...")

        for i, item in enumerate(self.dataset):
            try:
                xml_content = item.get('body', '')
                if not xml_content:
                    continue

                cleaned_xml = self.clean_xml_content(xml_content)
                features = self.extract_xml_features(cleaned_xml)

                # 创建数据行
                data_row = {
                    'raw_xml': cleaned_xml,
                    'label': item['label'],
                    'url': item.get('url', ''),
                    'has_doctype': features.get('has_doctype', 0),
                    'has_entity': features.get('has_entity', 0),
                    'has_system': features.get('has_system', 0),
                    'has_external': features.get('has_external', 0),
                    'entity_count': features.get('entity_count', 0),
                    'system_entity_count': features.get('system_entity_count', 0),
                    'has_external_ref': features.get('has_external_ref', 0),
                    'has_parameter_entity': features.get('has_parameter_entity', 0),
                    'xml_length': features.get('length', 0)
                }

                # 如果是恶意请求，添加攻击类型
                if item['label'] == 1:
                    data_row['attack_type'] = item.get('attack_name', 'unknown')
                    data_row['attack_category'] = item.get('attack_category', 'unknown')
                else:
                    data_row['attack_type'] = 'normal'
                    data_row['attack_category'] = 'normal'

                cleaned_data.append(data_row)

                if (i + 1) % 50 == 0:
                    print(f"  已处理 {i + 1}/{len(self.dataset)} 个样本")

            except Exception as e:
                print(f"处理第 {i} 个数据项时出错: {e}")
                continue

        # 转换为DataFrame
        df = pd.DataFrame(cleaned_data)

        # 检查数据分布
        print("\n" + "=" * 40)
        print("数据分布统计")
        print("=" * 40)
        print(f"总样本数: {len(df)}")
        print(f"正常样本: {len(df[df['label'] == 0])}")
        print(f"恶意样本: {len(df[df['label'] == 1])}")

        print("\n特征统计:")
        feature_stats = [
            ('包含DOCTYPE', 'has_doctype'),
            ('包含ENTITY', 'has_entity'),
            ('包含SYSTEM', 'has_system'),
            ('包含外部引用', 'has_external'),
            ('有外部资源', 'has_external_ref'),
            ('参数实体', 'has_parameter_entity')
        ]

        for desc, col in feature_stats:
            if col in df.columns:
                count = df[col].sum()
                print(f"  {desc}: {count} 个样本 ({count / len(df):.1%})")

        # 保存数据集
        df.to_csv(output_file, index=False, encoding='utf-8')
        print(f"\n✓ 数据集已保存到: {output_file}")

        return df


# 使用示例
def test_cleaner():
    """测试数据清洗器"""
    cleaner = DataCleaner()
    if cleaner.load_data("normal_traffic.json", "malicious_traffic.json"):
        dataset_df = cleaner.create_dataset("test_dataset.csv")
        if dataset_df is not None:
            print("\n数据集前3行:")
            print(dataset_df.head(3))
    else:
        print("测试失败")


if __name__ == "__main__":
    test_cleaner()