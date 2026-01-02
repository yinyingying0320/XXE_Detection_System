import pickle

import joblib
import numpy as np

import tensorflow as tf
from tensorflow.keras.models import load_model
from config import *
from src.data_cleaner import DataCleaner
from src.utils import preprocess_xml_text

class ModelPredictor:
    def __init__(self, model_type="rf"):
        """初始化预测器（支持rf=随机森林，lstm=LSTM，svm=SVM）"""
        self.model_type = model_type
        self.model = None
        self.tfidf = None
        self.tokenizer = None
        self.scaler = None  # 新增特征缩放器（用于SVM）
        self.cleaner = DataCleaner()  # 用于特征提取
        self.load_models()

    def load_models(self):
        """加载训练好的模型和预处理工具"""

        if self.model_type == "rf":
            # 加载随机森林模型
            self.model = joblib.load(RF_MODEL_PATH)
            self.tfidf = joblib.load(TFIDF_PATH)
            print("随机森林模型加载完成")
        elif self.model_type == "lstm":
            # 加载LSTM模型
            self.model = load_model(LSTM_MODEL_PATH)
            with open(TOKENIZER_PATH, 'rb') as f:
                self.tokenizer = pickle.load(f)
            print("LSTM模型加载完成")
        elif self.model_type == "svm":  # 新增SVM模型加载
            # 加载SVM模型
            self.model = joblib.load(SVM_MODEL_PATH)
            self.tfidf = joblib.load(TFIDF_PATH)
            self.scaler = joblib.load(SCALER_PATH)
            print("SVM模型加载完成")
        else:
            raise ValueError("model_type仅支持'rf'、'lstm'或'svm'")

    def predict_single(self, xml_content):
        """预测单条XML是否为恶意"""
        # 1. 清洗XML
        cleaned_xml = self.cleaner.clean_xml_content(xml_content)
        if not cleaned_xml:
            return {"is_malicious": False, "confidence": 0.0, "error": "XML内容为空"}

        # 2. 提取结构化特征
        features = self.cleaner.extract_xml_features(cleaned_xml)
        structured_features = np.array([
            features.get('has_doctype', 0),
            features.get('has_entity', 0),
            features.get('has_system', 0),
            features.get('has_external', 0),
            features.get('entity_count', 0),
            features.get('system_entity_count', 0),
            features.get('has_external_ref', 0),
            features.get('has_parameter_entity', 0),
            features.get('xml_length', 0)
        ])

        # 3. 处理文本特征
        cleaned_text = preprocess_xml_text(cleaned_xml)
        if self.model_type == "rf":
            text_features = self.tfidf.transform([cleaned_text]).toarray()[0]
            combined_features = np.hstack((structured_features, text_features)).reshape(1, -1)
            # 预测
            prediction = self.model.predict(combined_features)[0]
            confidence = self.model.predict_proba(combined_features)[0][1]  # 恶意的置信度
        elif self.model_type == "lstm":  # lstm
            text_seq = self.tokenizer.texts_to_sequences([cleaned_text])
            text_pad = tf.keras.preprocessing.sequence.pad_sequences(
                text_seq,
                maxlen=MAX_SEQUENCE_LENGTH,
                padding="post",
                truncating="post"
            )
            struct_features = structured_features.reshape(1, -1)  # 保持 (1, 9)
            # 预测（传入两个输入）
            confidence = self.model.predict([struct_features, text_pad])[0][0]
            prediction = 1 if confidence > 0.5 else 0
        elif self.model_type == "svm":  # 新增SVM预测逻辑
            text_features = self.tfidf.transform([cleaned_text]).toarray()[0]
            combined_features = np.hstack((structured_features, text_features)).reshape(1, -1)
            # SVM需要特征归一化
            scaled_features = self.scaler.transform(combined_features)
            prediction = self.model.predict(scaled_features)[0]
            confidence = self.model.predict_proba(scaled_features)[0][1]  # 恶意的置信度

        # 4. 返回结果
        print(features)
        return {
            "is_malicious": bool(prediction),
            "confidence": round(float(confidence), 4),
            "model_type": self.model_type,
            "features": features
        }

    def predict_batch(self, xml_list):
        """批量预测XML列表"""
        results = []
        for xml in xml_list:
            results.append(self.predict_single(xml))
        return results