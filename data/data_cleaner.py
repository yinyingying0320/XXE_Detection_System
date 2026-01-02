import json
import pandas as pd
import re
from bs4 import BeautifulSoup
import xml.etree.ElementTree as ET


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

            # 为正常数据添加标签
            for item in normal_data:
                item['label'] = 0
                self.dataset.append(item)

            # 为恶意数据添加标签
            for item in malicious_data:
                item['label'] = 1
                self.dataset.append(item)

            print(f"数据加载完成: 正常样本 {len(normal_data)} 个, 恶意样本 {len(malicious_data)} 个")

        except FileNotFoundError as e:
            print(f"文件未找到: {e}")

    def clean_xml_content(self, xml_string):
        """清理XML内容"""
        try:
            # 移除多余的空白字符
            cleaned = re.sub(r'\s+', ' ', xml_string).strip()

            # 尝试解析XML，如果无效则返回原始内容
            try:
                ET.fromstring(cleaned)
            except:
                pass

            return cleaned
        except Exception as e:
            print(f"XML清理错误: {e}")
            return xml_string

    def extract_xml_features(self, xml_string):
        """从XML中提取基本特征（用于验证）"""
        features = {}
        try:
            features['has_doctype'] = 1 if '<!DOCTYPE' in xml_string.upper() else 0
            features['has_entity'] = 1 if '<!ENTITY' in xml_string.upper() else 0
            features['has_system'] = 1 if 'SYSTEM' in xml_string.upper() else 0
            features['has_external'] = 1 if 'http://' in xml_string.lower() or 'file://' in xml_string.lower() else 0
            features['length'] = len(xml_string)

            # 统计实体数量
            entity_count = len(re.findall(r'<!ENTITY', xml_string, re.IGNORECASE))
            features['entity_count'] = entity_count

        except Exception as e:
            print(f"特征提取错误: {e}")

        return features

    def create_dataset(self, output_file="xxe_dataset.csv"):
        """创建最终数据集"""
        cleaned_data = []

        for item in self.dataset:
            try:
                xml_content = item.get('body', '')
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
                    'xml_length': features.get('length', 0)
                }

                # 如果是恶意请求，添加攻击类型
                if item['label'] == 1:
                    data_row['attack_type'] = item.get('attack_name', 'unknown')
                else:
                    data_row['attack_type'] = 'normal'

                cleaned_data.append(data_row)

            except Exception as e:
                print(f"处理数据项错误: {e}")
                continue

        # 转换为DataFrame
        df = pd.DataFrame(cleaned_data)

        # 检查数据分布
        print("\n数据分布统计:")
        print(f"总样本数: {len(df)}")
        print(f"正常样本: {len(df[df['label'] == 0])}")
        print(f"恶意样本: {len(df[df['label'] == 1])}")

        print("\n特征统计:")
        print(f"包含DOCTYPE的样本: {df['has_doctype'].sum()}")
        print(f"包含ENTITY的样本: {df['has_entity'].sum()}")
        print(f"包含SYSTEM的样本: {df['has_system'].sum()}")

        # 保存数据集
        df.to_csv(output_file, index=False, encoding='utf-8')
        print(f"\n数据集已保存到: {output_file}")

        return df


# 使用示例
if __name__ == "__main__":
    cleaner = DataCleaner()
    cleaner.load_data()
    dataset_df = cleaner.create_dataset()

    # 显示数据集前几行
    print("\n数据集前5行:")
    print(dataset_df.head())
