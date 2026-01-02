import re
import matplotlib.pyplot as plt
import seaborn as sns
from sklearn.metrics import confusion_matrix, classification_report
import numpy as np

def preprocess_xml_text(xml_text):
    """预处理XML文本为纯文本（用于TF-IDF/LSTM）"""
    if not xml_text:
        return ""
    # 移除XML标签
    text = re.sub(r'<[^>]+>', ' ', xml_text)
    # 移除特殊字符（保留字母、数字、空格）
    text = re.sub(r'[^\w\s]', ' ', text)
    # 转为小写+去重空格
    text = text.lower().strip()
    text = re.sub(r'\s+', ' ', text)
    return text

def plot_model_history(history):
    """绘制LSTM训练历史（准确率+损失）"""
    # 添加中文字体设置
    plt.rcParams['font.sans-serif'] = ['SimHei']  # 黑体（Windows系统）
    plt.rcParams['axes.unicode_minus'] = False  # 解决负号显示问题
    plt.figure(figsize=(12, 4))
    # 准确率图
    plt.subplot(1, 2, 1)
    plt.plot(history.history['accuracy'], label='训练准确率', color='blue')
    plt.plot(history.history['val_accuracy'], label='验证准确率', color='orange')
    plt.xlabel('Epoch')
    plt.ylabel('准确率')
    plt.title('模型准确率变化')
    plt.legend()
    # 损失图
    plt.subplot(1, 2, 2)
    plt.plot(history.history['loss'], label='训练损失', color='blue')
    plt.plot(history.history['val_loss'], label='验证损失', color='orange')
    plt.xlabel('Epoch')
    plt.ylabel('损失')
    plt.title('模型损失变化')
    plt.legend()
    plt.tight_layout()
    plt.savefig("./model_training_history.png")
    plt.show()

def evaluate_model(y_true, y_pred, model_name):
    """评估模型性能（分类报告+混淆矩阵）"""
    # 添加中文字体设置
    plt.rcParams['font.sans-serif'] = ['SimHei']  # 黑体（Windows系统）
    plt.rcParams['axes.unicode_minus'] = False  # 解决负号显示问题
    print(f"\n{model_name}模型评估报告：")
    print(classification_report(y_true, y_pred))
    # 混淆矩阵可视化
    cm = confusion_matrix(y_true, y_pred)
    plt.figure(figsize=(8, 6))
    sns.heatmap(cm, annot=True, fmt='d', cmap='Blues',
                xticklabels=['正常（0）', '恶意（1）'],
                yticklabels=['正常（0）', '恶意（1）'])
    plt.xlabel('预测标签')
    plt.ylabel('真实标签')
    plt.title(f'{model_name}混淆矩阵')
    plt.savefig(f"./{model_name}_confusion_matrix.png")
    plt.show()