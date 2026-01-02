from src.model_predictor1 import ModelPredictor



# 初始化综合检测预测器
predictor = ModelPredictor(model_type="ensemble")

# 检测单条XML
xml_content = """test
"""
result = predictor.predict_single(xml_content)
print(f"是否恶意: {result['is_malicious']}")
print(f"综合置信度: {result['confidence']}")
print(f"各模型置信度: {result['sub_confidences']}")
