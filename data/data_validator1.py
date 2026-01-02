import pandas as pd
import matplotlib.pyplot as plt
import seaborn as sns
import numpy as np


class DataValidator:
    def __init__(self, dataset_file="xxe_dataset.csv"):
        self.dataset_file = dataset_file
        self.df = None

    def load_and_validate(self):
        """加载并验证数据集"""
        try:
            self.df = pd.read_csv(self.dataset_file)
            print("✓ 数据集加载成功")
            return True
        except Exception as e:
            print(f"✗ 数据集加载失败: {e}")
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

        if 'attack_type' in self.df.columns:
            print("\n攻击类型分布:")
            print(self.df['attack_type'].value_counts())

        print("\n数值特征统计:")
        numeric_features = ['has_doctype', 'has_entity', 'has_system', 'has_external', 'entity_count', 'xml_length']
        # 只显示存在的特征
        existing_features = [f for f in numeric_features if f in self.df.columns]
        print(self.df[existing_features].describe())

    def visualize_distribution(self, save_path=None):
        """可视化数据分布（修复版本）"""
        if self.df is None:
            print("请先加载数据集")
            return

        # 设置中文字体（如果需要）
        plt.rcParams['font.sans-serif'] = ['SimHei', 'DejaVu Sans']
        plt.rcParams['axes.unicode_minus'] = False

        # 创建子图
        fig, axes = plt.subplots(2, 3, figsize=(18, 12))
        fig.suptitle('XXE数据集分布可视化', fontsize=16, fontweight='bold')

        try:
            # 1. 标签分布
            label_counts = self.df['label'].value_counts()
            axes[0, 0].bar(['正常 (0)', '恶意 (1)'], label_counts.values,
                           color=['lightblue', 'lightcoral'], alpha=0.7)
            axes[0, 0].set_title('标签分布')
            axes[0, 0].set_ylabel('样本数量')
            # 在柱状图上显示数值
            for i, v in enumerate(label_counts.values):
                axes[0, 0].text(i, v + 0.5, str(v), ha='center', va='bottom')

            # 2. 攻击类型分布（如果存在）
            if 'attack_type' in self.df.columns:
                attack_counts = self.df['attack_type'].value_counts()
                if len(attack_counts) > 10:  # 如果类型太多，只显示前10个
                    attack_counts = attack_counts.head(10)
                axes[0, 1].bar(range(len(attack_counts)), attack_counts.values,
                               color='lightgreen', alpha=0.7)
                axes[0, 1].set_title('攻击类型分布')
                axes[0, 1].set_ylabel('样本数量')
                axes[0, 1].set_xticks(range(len(attack_counts)))
                axes[0, 1].set_xticklabels(attack_counts.index, rotation=45, ha='right')
                # 在柱状图上显示数值
                for i, v in enumerate(attack_counts.values):
                    axes[0, 1].text(i, v + 0.5, str(v), ha='center', va='bottom', fontsize=8)
            else:
                axes[0, 1].text(0.5, 0.5, '无攻击类型数据',
                                ha='center', va='center', transform=axes[0, 1].transAxes)
                axes[0, 1].set_title('攻击类型分布')

            # 3. 特征分布 - 使用饼图或柱状图
            features_to_plot = ['has_doctype', 'has_entity', 'has_system']
            existing_features = [f for f in features_to_plot if f in self.df.columns]

            for i, feature in enumerate(existing_features):
                row = 1
                col = i
                if i >= 3:  # 如果特征太多，调整布局
                    row = 2
                    col = i - 3

                feature_counts = self.df[feature].value_counts()
                axes[row, col].pie(feature_counts.values, labels=[f'无{feature}', f'有{feature}'],
                                   autopct='%1.1f%%', startangle=90, colors=['lightgray', 'orange'])
                axes[row, col].set_title(f'{feature} 分布')

            # 4. 实体数量分布 - 修复hist的title问题
            if 'entity_count' in self.df.columns:
                axes[1, 2].hist(self.df['entity_count'], bins=20, color='purple', alpha=0.7, edgecolor='black')
                axes[1, 2].set_title('实体数量分布')
                axes[1, 2].set_xlabel('实体数量')
                axes[1, 2].set_ylabel('频率')

            # 5. XML长度分布
            if 'xml_length' in self.df.columns:
                # 如果数据量太大，使用对数尺度
                if self.df['xml_length'].max() > 1000:
                    axes[0, 2].hist(self.df['xml_length'], bins=30, color='teal', alpha=0.7, edgecolor='black')
                    axes[0, 2].set_yscale('log')
                else:
                    axes[0, 2].hist(self.df['xml_length'], bins=30, color='teal', alpha=0.7, edgecolor='black')
                axes[0, 2].set_title('XML长度分布')
                axes[0, 2].set_xlabel('XML长度')
                axes[0, 2].set_ylabel('频率')

            plt.tight_layout()

            if save_path:
                plt.savefig(save_path, dpi=300, bbox_inches='tight')
                print(f"✓ 可视化图表已保存到: {save_path}")

            plt.show()

        except Exception as e:
            print(f"可视化过程中出现错误: {e}")
            # 简化版本的可视化
            self.simple_visualization()

    def simple_visualization(self):
        """简化版本的可视化"""
        fig, axes = plt.subplots(2, 2, figsize=(12, 10))

        # 标签分布
        self.df['label'].value_counts().plot(kind='bar', ax=axes[0, 0])
        axes[0, 0].set_xlabel('标签')
        axes[0, 0].set_ylabel('数量')
        axes[0, 0].set_xticklabels(['正常', '恶意'], rotation=0)

        # 实体数量分布
        if 'entity_count' in self.df.columns:
            self.df['entity_count'].plot(kind='hist', ax=axes[0, 1], bins=20)
            axes[0, 1].set_xlabel('实体数量')
            axes[0, 1].set_ylabel('频率')

        # XML长度分布
        if 'xml_length' in self.df.columns:
            self.df['xml_length'].plot(kind='hist', ax=axes[1, 0], bins=30)
            axes[1, 0].set_xlabel('XML长度')
            axes[1, 0].set_ylabel('频率')

        # 特征相关性热力图
        numeric_cols = self.df.select_dtypes(include=[np.number]).columns
        if len(numeric_cols) > 1:
            corr_matrix = self.df[numeric_cols].corr()
            im = axes[1, 1].imshow(corr_matrix, cmap='coolwarm', aspect='auto')
            axes[1, 1].set_title('特征相关性')
            axes[1, 1].set_xticks(range(len(numeric_cols)))
            axes[1, 1].set_yticks(range(len(numeric_cols)))
            axes[1, 1].set_xticklabels(numeric_cols, rotation=45)
            axes[1, 1].set_yticklabels(numeric_cols)
            plt.colorbar(im, ax=axes[1, 1])

        plt.tight_layout()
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
        null_counts = self.df.isnull().sum()
        for col, count in null_counts.items():
            if count > 0:
                print(f"  {col}: {count} 个空值")

        if null_counts.sum() == 0:
            print("  ✓ 无空值")

        # 检查重复数据
        duplicates = self.df.duplicated(subset=['raw_xml']).sum()
        print(f"\n重复的XML样本: {duplicates}")
        if duplicates > 0:
            print("⚠️  建议清理重复数据")

        # 检查XML长度异常值
        if 'xml_length' in self.df.columns:
            q1 = self.df['xml_length'].quantile(0.25)
            q3 = self.df['xml_length'].quantile(0.75)
            iqr = q3 - q1
            lower_bound = q1 - 1.5 * iqr
            upper_bound = q3 + 1.5 * iqr

            outliers = self.df[(self.df['xml_length'] < lower_bound) | (self.df['xml_length'] > upper_bound)]
            print(f"XML长度异常值: {len(outliers)} 个")

        # 验证标签一致性
        if 'has_doctype' in self.df.columns:
            normal_with_doctype = self.df[(self.df['label'] == 0) & (self.df['has_doctype'] == 1)]
            malicious_without_doctype = self.df[(self.df['label'] == 1) & (self.df['has_doctype'] == 0)]

            print(f"\n标签一致性检查:")
            print(f"正常样本但包含DOCTYPE: {len(normal_with_doctype)} 个")
            print(f"恶意样本但不包含DOCTYPE: {len(malicious_without_doctype)} 个")

            if len(normal_with_doctype) > len(self.df) * 0.1:
                print("⚠️  较多正常样本包含DOCTYPE，可能需要检查数据质量")

        # 检查特征有效性
        print(f"\n特征有效性检查:")
        binary_features = ['has_doctype', 'has_entity', 'has_system', 'has_external']
        for feature in binary_features:
            if feature in self.df.columns:
                unique_values = self.df[feature].unique()
                print(f"  {feature}: 取值 {sorted(unique_values)}")

        print(f"\n数据集基本信息:")
        print(f"  特征数量: {len(self.df.columns)}")
        print(f"  内存使用: {self.df.memory_usage(deep=True).sum() / 1024 / 1024:.2f} MB")


# 使用示例
def test_validator():
    """测试数据验证器"""
    validator = DataValidator("xxe_dataset.csv")
    if validator.load_and_validate():
        validator.basic_statistics()
        validator.check_data_quality()
        validator.visualize_distribution("dataset_visualization.png")
    else:
        print("测试失败")


if __name__ == "__main__":
    test_validator()