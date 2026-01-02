import json
import pandas as pd
import re
from config import *




class DataCleaner:
    def __init__(self):
        self.normal_data = None  # 正常XML数据
        self.malicious_data = None  # 恶意XML数据

    def load_data(self, normal_path=NORMAL_DATA_PATH, malicious_path=MALICIOUS_DATA_PATH):
        """加载JSON格式的原始数据"""
        # 加载正常数据
        with open(normal_path, "r", encoding="utf-8") as f:
            self.normal_data = json.load(f)
        # 加载恶意数据
        with open(malicious_path, "r", encoding="utf-8") as f:
            self.malicious_data = json.load(f)
        print(f"加载完成：正常样本{len(self.normal_data)}条，恶意样本{len(self.malicious_data)}条")

    def clean_xml_content(self, xml_str):
        """清洗XML文本（去除非法字符、多余空格）"""
        if not xml_str:
            return ""
        # 去除空字符和控制字符
        xml_str = re.sub(r'[\x00-\x08\x0b\x0c\x0e-\x1f]', '', xml_str)
        # 去除多余空格
        xml_str = re.sub(r'\s+', ' ', xml_str).strip()
        return xml_str

    def extract_xml_features(self, xml_str):
        """提取XML的结构化特征（针对XXE检测）"""
        xml_lower = xml_str.lower()
        features = {}
        # 1. 基础结构特征
        features["has_doctype"] = 1 if "<!doctype" in xml_lower else 0
        features["has_entity"] = 1 if "<!entity" in xml_lower else 0
        features["has_system"] = 1 if "system" in xml_lower and "<!entity" in xml_lower else 0
        features["has_external"] = 1 if "external" in xml_lower else 0
        features["has_parameter_entity"] = 1 if "<!entity %" in xml_lower else 0
        features["xml_length"] = len(xml_str)

        # 2. 实体计数
        entity_pattern = r'<!entity\s+[^>]+>'
        features["entity_count"] = len(re.findall(entity_pattern, xml_lower, re.IGNORECASE))
        system_entity_pattern = r'<!entity\s+[^>]+system\s+["\']'
        features["system_entity_count"] = len(re.findall(system_entity_pattern, xml_lower, re.IGNORECASE))

        # 3. 外部引用检测（危险协议）
        dangerous_protocols = r'(file:|http:|ftp:|php:|data:|//)'
        features["has_external_ref"] = 1 if re.search(dangerous_protocols, xml_lower) and features["has_system"] else 0
        return features

    def create_dataset(self, save_path=DATASET_PATH):
        """创建标注数据集（含原始XML和特征）"""
        # 处理正常样本（标签0）
        normal_df = pd.DataFrame(self.normal_data)
        normal_df["label"] = 0
        # 处理恶意样本（标签1）
        malicious_df = pd.DataFrame(self.malicious_data)
        malicious_df["label"] = 1

        # 合并数据集
        df = pd.concat([normal_df, malicious_df], ignore_index=True)
        # 清洗XML内容
        df["raw_xml"] = df["raw_xml"].apply(self.clean_xml_content)
        # 提取结构化特征并确保正确合并
        feature_list = df["raw_xml"].apply(self.extract_xml_features)
        feature_df = pd.DataFrame(list(feature_list))  # 确保转换为DataFrame
        # 合并特征和原始数据
        df = pd.concat([df, feature_df], axis=1)
        # 保存数据集
        df.to_csv(save_path, index=False, encoding="utf-8")
        print(f"数据集已保存到{save_path}，共{len(df)}条样本")
        # 调试：打印数据集列名，确认特征列已存在
        print("数据集列名：", df.columns.tolist())
        return df