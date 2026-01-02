import pandas as pd
import matplotlib.pyplot as plt
import seaborn as sns


class DataValidator:
    def __init__(self, dataset_file="xxe_dataset.csv"):
        self.dataset_file = dataset_file
        self.df = None

    def load_and_validate(self):
        """加载并验证数据集"""
        try:
            self.df = pd.read_csv(self.dataset_file)
            print("数据集加载成功")
            return True
        except Exception as e:
            print(f"数据集加载失败: {e}")
            return False

    def basic_statistics(self):
        """基本统计信息"""
        if self.df is None:
            print("请先加载数据集")
            return

        print("=" * 50)
        print("数据集基本统计信息")
        print("=" * 50)

        print(f"总样本数: {len(self.df)}")
        print(f"正常样本 (Label 0): {len(self.df[self.df['label'] == 0])}")
        print(f"恶意样本 (Label 1): {len(self.df[self.df['label'] == 1])}")
        print(f"正常样本比例: {len(self.df[self.df['label'] == 0]) / len(self.df):.2%}")
        print(f"恶意样本比例: {len(self.df[self.df['label'] == 1]) / len(self.df):.2%}")

        print("\n攻击类型分布:")
        print(self.df['attack_type'].value_counts())

        print("\n数值特征统计:")
        numeric_features = ['has_doctype', 'has_entity', 'has_system', 'has_external', 'entity_count', 'xml_length']
        print(self.df[numeric_features].describe())

    def visualize_distribution(self):
        """可视化数据分布"""
        if self.df is None:
            return

        fig, axes = plt.subplots(2, 3, figsize=(15, 10))

        # 标签分布
        self.df['label'].value_counts().plot(kind='bar', ax=axes[0, 0])
        axes[0, 0].set_title('Label Distribution')  # 显式设置标题
        axes[0, 0].set_xticklabels(['Normal (0)', 'Malicious (1)'], rotation=0)

        # 攻击类型分布
        self.df['attack_type'].value_counts().plot(kind='bar', ax=axes[0, 1])
        axes[0, 1].set_title('Attack Type Distribution')

        # 特征分布
        self.df['has_doctype'].value_counts().plot(kind='bar', ax=axes[0, 2])
        axes[0, 2].set_title('Has DOCTYPE')

        self.df['has_entity'].value_counts().plot(kind='bar', ax=axes[1, 0])
        axes[1, 0].set_title('Has ENTITY')

        self.df['entity_count'].hist(ax=axes[1, 2])
        axes[1, 2].set_title('Entity Count Distribution')

        plt.tight_layout()
        plt.savefig('dataset_distribution.png', dpi=300, bbox_inches='tight')
        plt.show()

    def check_data_quality(self):
        """检查数据质量"""
        if self.df is None:
            return

        print("\n" + "=" * 50)
        print("数据质量检查")
        print("=" * 50)

        # 检查空值
        print("空值统计:")
        print(self.df.isnull().sum())

        # 检查重复数据
        duplicates = self.df.duplicated(subset=['raw_xml']).sum()
        print(f"\n重复的XML样本: {duplicates}")

        # 检查XML长度异常值
        q1 = self.df['xml_length'].quantile(0.25)
        q3 = self.df['xml_length'].quantile(0.75)
        iqr = q3 - q1
        lower_bound = q1 - 1.5 * iqr
        upper_bound = q3 + 1.5 * iqr

        outliers = self.df[(self.df['xml_length'] < lower_bound) | (self.df['xml_length'] > upper_bound)]
        print(f"XML长度异常值: {len(outliers)} 个")

        # 验证标签一致性
        normal_with_doctype = self.df[(self.df['label'] == 0) & (self.df['has_doctype'] == 1)]
        malicious_without_doctype = self.df[(self.df['label'] == 1) & (self.df['has_doctype'] == 0)]

        print(f"\n标签一致性检查:")
        print(f"正常样本但包含DOCTYPE: {len(normal_with_doctype)} 个")
        print(f"恶意样本但不包含DOCTYPE: {len(malicious_without_doctype)} 个")


# 使用示例
if __name__ == "__main__":
    validator = DataValidator()
    if validator.load_and_validate():
        validator.basic_statistics()
        validator.check_data_quality()
        validator.visualize_distribution()