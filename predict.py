
from src.model_predictor import ModelPredictor



def main():
    # 初始化预测器（选择rf或lstm）
    predictor = ModelPredictor(model_type="lstm")

    # 测试正常XML
    normal_xml = """<?xml version="1.0" encoding="UTF-8"?>
<Users>
   <user id="1">
       <name>张三</name>
       <age>18</age>
       <address>广州</address>
   </user>
   <user id="2">
       <name>李四</name>
       <age>25</age>
       <address>哈尔滨</address>
   </user>
</Users>
    """

    # 测试恶意XML（XXE攻击）
    malicious_xml = """<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE root [
  <!ENTITY file SYSTEM "file:///etc/passwd">
]>
<root>
  <message>&file;</message>
</root>
    """

    # 预测
    print("=== 正常XML预测结果 ===")
    result1 = predictor.predict_single(normal_xml)
    print(f"是否恶意：{result1['is_malicious']}")
    print(f"置信度：{result1['confidence']}")

    print("\n=== 恶意XML预测结果 ===")
    result2 = predictor.predict_single(malicious_xml)
    print(f"是否恶意：{result2['is_malicious']}")
    print(f"置信度：{result2['confidence']}")


if __name__ == "__main__":
    main()