import numpy as np
import joblib
import pickle
from config import *
from src.data_cleaner import DataCleaner
from src.utils import preprocess_xml_text


class ModelPredictor:
    def __init__(self, model_type="ensemble"):  # 默认使用集成模型
        """初始化预测器（支持ensemble=综合检测）"""
        self.model_type = model_type
        self.models = {}  # 存储多个模型
        self.tfidf = None
        self.cleaner = DataCleaner()
        self.load_models()

    def load_models(self):
        """加载所有模型（综合检测需要）"""
        if self.model_type == "ensemble":
            # 加载SVM
            self.models['svm'] = joblib.load(SVM_MODEL_PATH)
            # 加载随机森林
            self.models['rf'] = joblib.load(RF_MODEL_PATH)
            # 加载MLP（替代原LSTM）
            self.models['lstm'] = joblib.load(LSTM_MODEL_PATH)
            # 加载预处理工具
            self.tfidf = joblib.load(TFIDF_PATH)
                # 新增：加载scaler用于SVM特征归一化
            self.scaler = joblib.load(SCALER_PATH)
            print("综合检测模型加载完成")
        elif self.model_type == "rf":
            # 加载随机森林模型
            self.model = joblib.load(RF_MODEL_PATH)
            self.tfidf = joblib.load(TFIDF_PATH)
            print("随机森林模型加载完成")
        elif self.model_type == "lstm":
            # 加载MLP模型（命名沿用lstm，兼容配置路径）
            self.model = joblib.load(LSTM_MODEL_PATH)
            self.scaler = joblib.load(SCALER_PATH)
            print("MLP模型加载完成")
        elif self.model_type == "svm":  # 新增SVM模型加载
            # 加载SVM模型
            self.model = joblib.load(SVM_MODEL_PATH)
            self.tfidf = joblib.load(TFIDF_PATH)
            self.scaler = joblib.load(SCALER_PATH)
            print("SVM模型加载完成")
        else:
            raise ValueError("model_type仅支持'rf'、'lstm'、'ensemble'或'svm'")

    # 修改model_predictor1.py中的predict_single方法
    def predict_single(self, xml_content):
        final_confidence = None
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

        # 3. 处理文本特征并获取各模型置信度
        cleaned_text = preprocess_xml_text(cleaned_xml)
        structured_reshaped = structured_features.reshape(1, -1)
        text_features = self.tfidf.transform([cleaned_text]).toarray()
        combined_rf_svm = np.hstack((structured_reshaped, text_features))

        # 综合检测时SVM需要特征归一化（新增代码）
        if self.model_type == "ensemble":
            combined_rf_svm_scaled = self.scaler.transform(combined_rf_svm)
        else:
            combined_rf_svm_scaled = combined_rf_svm

        # 各模型置信度（恶意样本的概率）
        # 使用归一化后的特征（修改此处）
        conf_svm = self.models['svm'].predict_proba(combined_rf_svm_scaled)[0][
            1] if self.model_type == "ensemble" else 0
        conf_rf = self.models['rf'].predict_proba(combined_rf_svm)[0][1] if self.model_type == "ensemble" else 0

        # MLP单独处理（替代LSTM，输入与SVM一致的标准化特征）
        if self.model_type == "ensemble":
            conf_lstm = self.models['lstm'].predict_proba(combined_rf_svm_scaled)[0][1]
        else:
            conf_lstm = 0

        # 4. 综合置信度计算（按权重融合）
        if self.model_type == "ensemble":
            final_confidence = (conf_svm * 0.4) + (conf_rf * 0.35) + (conf_lstm * 0.25)
            prediction = 1 if final_confidence > 0.5 else 0
        elif self.model_type == "rf":
            text_features = self.tfidf.transform([cleaned_text]).toarray()[0]
            combined_features = np.hstack((structured_features, text_features)).reshape(1, -1)
            # 预测
            prediction = self.model.predict(combined_features)[0]
            confidence = self.model.predict_proba(combined_features)[0][1]  # 恶意的置信度
        elif self.model_type == "lstm":  # lstm
            text_features = self.tfidf.transform([cleaned_text]).toarray()[0]
            combined_features = np.hstack((structured_features, text_features)).reshape(1, -1)
            scaled_features = self.scaler.transform(combined_features)
            confidence = self.model.predict_proba(scaled_features)[0][1]
            prediction = 1 if confidence > 0.5 else 0
        elif self.model_type == "svm":  # 新增SVM预测逻辑
            text_features = self.tfidf.transform([cleaned_text]).toarray()[0]
            combined_features = np.hstack((structured_features, text_features)).reshape(1, -1)
            # SVM需要特征归一化
            scaled_features = self.scaler.transform(combined_features)
            prediction = self.model.predict(scaled_features)[0]
            confidence = self.model.predict_proba(scaled_features)[0][1]  # 恶意的置信度

        # 5. 返回结果
        # 注意：移除重复的sub_confidences键
        return {
            "is_malicious": bool(prediction),
            "confidence": round(float(final_confidence) if self.model_type == "ensemble" else confidence, 4),
            "model_type": self.model_type,
            "sub_confidences": {  # 只保留一个sub_confidences
                "svm": round(float(conf_svm), 4),
                "rf": round(float(conf_rf), 4),
                "lstm": round(float(conf_lstm), 4)
            },
            "features": features
        }