import pandas as pd
import numpy as np
from sklearn.model_selection import train_test_split
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.ensemble import RandomForestClassifier
from sklearn.svm import SVC
from sklearn.preprocessing import StandardScaler
from sklearn.metrics import accuracy_score
from sklearn.utils import class_weight
from sklearn.neural_network import MLPClassifier
import joblib
import pickle
from config import *
from src.utils import preprocess_xml_text, evaluate_model


class ModelTrainer:
    def __init__(self, df):
        self.df = df  # 标注数据集
        self.X_combined = None  # 随机森林用：结构化+文本特征
        self.X_structured = None  # 结构化特征
        self.X_combined_svm = None  # 新增SVM用特征
        self.X_mlp = None  # MLP用特征（替换原LSTM）
        self.y = None  # 标签
        self.tfidf = None  # TF-IDF向量器
        self.scaler = None  # 特征缩放器（用于SVM/MLP）
        self.rf_model = None  # 随机森林模型
        self.lstm_model = None  # 兼容命名，实际为MLP模型
        self.svm_model = None  # 新增SVM模型

    # def prepare_features(self):
    #     """准备特征数据（结构化特征+文本特征）"""
    #     # 1. 结构化特征（已由DataCleaner提取）
    #     structured_cols = ['has_doctype', 'has_entity', 'has_system',
    #                        'has_external', 'entity_count', 'system_entity_count',
    #                        'has_external_ref', 'has_parameter_entity', 'xml_length']
    #     X_structured = self.df[structured_cols].values
    #
    #     # 2. 文本特征（TF-IDF，用于随机森林）
    #     self.tfidf = TfidfVectorizer(max_features=MAX_FEATURES, ngram_range=(1, 3))
    #     df["cleaned_text"] = self.df["raw_xml"].apply(preprocess_xml_text)
    #     X_text = self.tfidf.fit_transform(df["cleaned_text"]).toarray()
    #
    #     # 3. 合并特征（随机森林用）
    #     self.X_combined = np.hstack((X_structured, X_text))
    #
    #     # 4. 序列特征（LSTM用：文本转序列）
    #     self.tokenizer = Tokenizer(num_words=MAX_FEATURES)
    #     self.tokenizer.fit_on_texts(df["cleaned_text"])
    #     X_seq = self.tokenizer.texts_to_sequences(df["cleaned_text"])
    #     X_pad = pad_sequences(X_seq, maxlen=MAX_SEQUENCE_LENGTH)
    #     # 合并结构化特征和序列特征（LSTM用）
    #     self.X_combined_lstm = np.hstack((X_structured, X_pad))
    #
    #     # 标签
    #     self.y = self.df["label"].values
    #     print("特征准备完成：")
    #     print(f"随机森林特征形状：{self.X_combined.shape}")
    #     print(f"LSTM特征形状：{self.X_combined_lstm.shape}")

    def prepare_features(self):
        """准备特征数据（结构化特征+文本特征）"""
        # 检查必要的结构化列是否存在
        required_cols = ['has_doctype', 'has_entity', 'has_system',
                         'has_external', 'entity_count', 'system_entity_count',
                         'has_external_ref', 'has_parameter_entity', 'xml_length']
        missing_cols = [col for col in required_cols if col not in self.df.columns]
        if missing_cols:
            raise ValueError(f"数据缺少必要的结构化特征列：{missing_cols}")
        # 1. 结构化特征（已由DataCleaner提取）
        structured_cols = ['has_doctype', 'has_entity', 'has_system',
                           'has_external', 'entity_count', 'system_entity_count',
                           'has_external_ref', 'has_parameter_entity', 'xml_length']
        x_structured = self.df[structured_cols].values  # 变量改为小写
        self.X_structured = x_structured

        # 2. 文本特征（TF-IDF，用于随机森林）
        self.tfidf = TfidfVectorizer(max_features=MAX_FEATURES, ngram_range=(1, 3))
        self.df["cleaned_text"] = self.df["raw_xml"].apply(preprocess_xml_text)  # 使用self.df
        x_text = self.tfidf.fit_transform(self.df["cleaned_text"]).toarray()  # 变量改为小写并使用self.df

        # 3. 合并特征（随机森林用）
        self.X_combined = np.hstack((x_structured, x_text))  # 使用小写变量

        # 4. SVM/MLP特征（带归一化处理）
        self.scaler = StandardScaler()
        self.X_combined_svm = self.scaler.fit_transform(self.X_combined)
        self.X_mlp = self.X_combined_svm

        # 标签
        print("样本标签分布：")
        print(self.df["label"].value_counts())  # 若正常样本远少于恶意样本，需平衡
        self.y = self.df["label"].values  # 使用self.df
        print("特征准备完成：")
        print(f"随机森林特征形状：{self.X_combined.shape}")
        print(f"SVM特征形状：{self.X_combined_svm.shape}")
        print(f"MLP特征形状：{self.X_mlp.shape}")


    def train_random_forest(self):
        """训练随机森林模型"""
        # 划分数据集
        X_train, X_test, y_train, y_test = train_test_split(
            self.X_combined, self.y, test_size=TEST_SIZE, random_state=RANDOM_STATE, stratify=self.y
        )
        # 初始化模型
        self.rf_model = RandomForestClassifier(
            n_estimators=100, max_depth=10, random_state=RANDOM_STATE, class_weight="balanced"
        )
        # 训练
        print("开始训练随机森林模型...")
        self.rf_model.fit(X_train, y_train)
        # 预测与评估
        y_pred = self.rf_model.predict(X_test)
        print(f"随机森林测试集准确率：{accuracy_score(y_test, y_pred):.4f}")
        evaluate_model(y_test, y_pred, "随机森林")
        # 保存模型
        joblib.dump(self.rf_model, RF_MODEL_PATH)
        joblib.dump(self.tfidf, TFIDF_PATH)
        print(f"随机森林模型已保存到{RF_MODEL_PATH}")

    def train_lstm(self):
        """使用MLP替代原LSTM（保持二分类置信度输出一致）"""
        X_train, X_test, y_train, y_test = train_test_split(
            self.X_mlp,
            self.y,
            test_size=TEST_SIZE,
            random_state=RANDOM_STATE,
            stratify=self.y
        )

        # 类别权重 -> 转为样本权重传入fit
        weights = class_weight.compute_sample_weight(class_weight="balanced", y=y_train)

        self.lstm_model = MLPClassifier(
            hidden_layer_sizes=(128, 64),
            activation="relu",
            solver="adam",
            alpha=1e-4,
            max_iter=200,
            random_state=RANDOM_STATE,
            early_stopping=True,
            validation_fraction=VAL_SPLIT,
            n_iter_no_change=10
        )

        print("开始训练MLP模型（替代LSTM）...")
        self.lstm_model.fit(
            X_train,
            y_train
        )

        # 评估
        y_pred = self.lstm_model.predict(X_test)
        print(f"MLP测试集准确率：{accuracy_score(y_test, y_pred):.4f}")
        evaluate_model(y_test, y_pred, "MLP")

        # 保存模型
        joblib.dump(self.lstm_model, LSTM_MODEL_PATH)
        print(f"MLP模型已保存到{LSTM_MODEL_PATH}")

    # 新增SVM训练方法
    def train_svm(self):
        """训练SVM模型"""
        # 划分数据集
        X_train, X_test, y_train, y_test = train_test_split(
            self.X_combined_svm, self.y, test_size=TEST_SIZE,
            random_state=RANDOM_STATE, stratify=self.y
        )

        # 初始化SVM模型（使用RBF核，对非线性数据效果较好）
        self.svm_model = SVC(
            kernel='rbf',
            C=1.0,  # 正则化参数
            gamma='scale',  # 核系数
            probability=True,  # 启用概率估计
            class_weight='balanced',  # 处理不平衡数据
            random_state=RANDOM_STATE
        )

        # 训练
        print("开始训练SVM模型...")
        self.svm_model.fit(X_train, y_train)

        # 预测与评估
        y_pred = self.svm_model.predict(X_test)
        print(f"SVM测试集准确率：{accuracy_score(y_test, y_pred):.4f}")
        evaluate_model(y_test, y_pred, "SVM")

        # 保存模型和缩放器
        joblib.dump(self.svm_model, SVM_MODEL_PATH)
        joblib.dump(self.scaler, SCALER_PATH)
        # TF-IDF向量器已在随机森林部分保存，这里无需重复保存
        print(f"SVM模型已保存到{SVM_MODEL_PATH}")

    def train_all(self):
        """一键训练所有模型"""
        self.prepare_features()
        self.train_random_forest()
        self.train_lstm()
        self.train_svm()  # 新增训练SVM