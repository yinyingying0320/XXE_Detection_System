# 数据相关配置
DATA_DIR = "./data"
NORMAL_DATA_PATH = f"{DATA_DIR}/normal_traffic.json"
MALICIOUS_DATA_PATH = f"{DATA_DIR}/malicious_traffic.json"
DATASET_PATH = f"{DATA_DIR}/xxe_dataset.csv"

# 模型相关配置
MODEL_DIR = "./model"
RF_MODEL_PATH = f"{MODEL_DIR}/xxe_detection_rf.pkl"
LSTM_MODEL_PATH = f"{MODEL_DIR}/xxe_detection_lstm.h5"
SVM_MODEL_PATH = f"{MODEL_DIR}/xxe_detection_svm.pkl"  # 新增SVM模型路径
TFIDF_PATH = f"{MODEL_DIR}/tfidf_vectorizer.pkl"
TOKENIZER_PATH = f"{MODEL_DIR}/tokenizer.pkl"
SCALER_PATH = f"{MODEL_DIR}/scaler.pkl"  # 新增特征缩放器路径

# 训练参数配置
TEST_SIZE = 0.1  # 测试集比例
VAL_SPLIT = 0.1  # 验证集比例（LSTM用）
RANDOM_STATE = 42  # 随机种子（保证可复现）
MAX_FEATURES = 1000  # TF-IDF/Tokenizer最大特征数
MAX_SEQUENCE_LENGTH = 100  # LSTM输入序列长度
EPOCHS = 5   # LSTM训练轮数
BATCH_SIZE = 16  # 批次大小