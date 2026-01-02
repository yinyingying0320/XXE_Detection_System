import logging
from typing import Dict, Any, List

import joblib
import numpy as np

from config import (
    LSTM_MODEL_PATH,
    RF_MODEL_PATH,
    SVM_MODEL_PATH,
    TFIDF_PATH,
    SCALER_PATH,
)
from src.data_cleaner import DataCleaner
from src.utils import preprocess_xml_text

logger = logging.getLogger(__name__)


class XXEPredictor:
    """与训练流程一致的XXE预测器（svm/rf/mlp）"""

    def __init__(self):
        self.models = {}
        self.tfidf = None
        self.scaler = None
        self.lstm_model = None  # 命名兼容，实际为MLP
        self.cleaner = DataCleaner()
        self.load_models()

    def load_models(self):
        """加载训练阶段产出的模型与预处理器"""
        try:
            self.models["svm"] = joblib.load(SVM_MODEL_PATH)
            self.models["rf"] = joblib.load(RF_MODEL_PATH)
            self.lstm_model = joblib.load(LSTM_MODEL_PATH)
            self.tfidf = joblib.load(TFIDF_PATH)
            self.scaler = joblib.load(SCALER_PATH)
            logger.info("所有模型加载成功")
        except Exception as e:
            logger.error(f"模型加载失败: {str(e)}")
            raise

    def _build_structured_features(self, xml_content: str) -> np.ndarray:
        """使用DataCleaner提取与训练一致的9维结构化特征"""
        cleaned_xml = self.cleaner.clean_xml_content(xml_content)
        feats = self.cleaner.extract_xml_features(cleaned_xml)
        structured = np.array([
            feats.get("has_doctype", 0),
            feats.get("has_entity", 0),
            feats.get("has_system", 0),
            feats.get("has_external", 0),
            feats.get("entity_count", 0),
            feats.get("system_entity_count", 0),
            feats.get("has_external_ref", 0),
            feats.get("has_parameter_entity", 0),
            feats.get("xml_length", 0),
        ]).reshape(1, -1)
        return structured

    def _build_text_features(self, cleaned_text: str) -> np.ndarray:
        """TF-IDF文本特征（与RF/SVM/MLP一致）"""
        return self.tfidf.transform([cleaned_text]).toarray()

    def predict(self, xml_content: str, model_type: str = "svm") -> Dict[str, Any]:
        """预测单条XML是否存在XXE风险"""
        if model_type not in ["svm", "rf", "lstm"]:
            raise ValueError(f"不支持的模型类型: {model_type}")

        cleaned_xml = self.cleaner.clean_xml_content(xml_content)
        if not cleaned_xml:
            return {
                "is_vulnerable": False,
                "confidence": 0.0,
                "error": "XML内容为空",
            }

        structured = self._build_structured_features(cleaned_xml)
        cleaned_text = preprocess_xml_text(cleaned_xml)
        text_features = self._build_text_features(cleaned_text)
        combined = np.hstack((structured, text_features))

        if model_type == "svm":
            combined = self.scaler.transform(combined)
            model = self.models["svm"]
        elif model_type == "rf":
            model = self.models["rf"]
        else:  # lstm -> 实际MLP
            combined = self.scaler.transform(combined)
            model = self.lstm_model

        prediction = model.predict(combined)[0]
        probability = model.predict_proba(combined)[0][1]

        return {
            "is_vulnerable": bool(prediction),
            "confidence": round(float(probability), 4),
            "model_used": model_type,
            "features": structured.flatten().tolist(),
        }

    def batch_predict(self, xml_contents: List[str], model_type: str = "svm") -> List[Dict[str, Any]]:
        """批量预测"""
        results = []
        for content in xml_contents:
            try:
                results.append(self.predict(content, model_type))
            except Exception as e:
                results.append(
                    {
                        "is_vulnerable": False,
                        "confidence": 0.0,
                        "error": str(e),
                    }
                )
        return results

    def get_models_info(self) -> Dict[str, Any]:
        """返回已加载模型信息"""
        return {
            "svm": {"loaded": "svm" in self.models, "features": "TF-IDF+结构化"},
            "rf": {"loaded": "rf" in self.models, "features": "TF-IDF+结构化"},
            "lstm": {"loaded": self.lstm_model is not None, "features": "TF-IDF+结构化"},
        }