import os
from datetime import timedelta


class Config:
    """基础配置类"""
    # 安全密钥
    SECRET_KEY = os.environ.get('SECRET_KEY') or 'dev-secret-key'

    # 数据库配置
    SQLALCHEMY_DATABASE_URI = os.environ.get('DATABASE_URL') or 'sqlite:///xxe_detection.db'
    SQLALCHEMY_TRACK_MODIFICATIONS = False

    # 会话配置
    PERMANENT_SESSION_LIFETIME = timedelta(days=7)

    # 文件上传配置
    UPLOAD_FOLDER = 'uploads'
    MAX_CONTENT_LENGTH = 16 * 1024 * 1024  # 16MB
    ALLOWED_EXTENSIONS = {'xml', 'txt'}

    # 模型配置
    MODEL_PATHS = {
        'svm': 'model/xxe_detection_svm.pkl',
        'rf': 'model/xxe_detection_rf.pkl',
        'lstm': 'model/xxe_detection_lstm.h5'
    }

    # 特征工程配置
    TFIDF_VECTORIZER_PATH = 'model/tfidf_vectorizer.pkl'
    SCALER_PATH = 'model/scaler.pkl'
    TOKENIZER_PATH = 'model/tokenizer.pkl'

    # 系统配置
    DETECTION_HISTORY_LIMIT = 1000
    LOG_RETENTION_DAYS = 30
    BACKUP_INTERVAL_HOURS = 24


class DevelopmentConfig(Config):
    """开发环境配置"""
    DEBUG = True
    TESTING = False


class ProductionConfig(Config):
    """生产环境配置"""
    DEBUG = False
    TESTING = False


class TestingConfig(Config):
    """测试环境配置"""
    TESTING = True
    SQLALCHEMY_DATABASE_URI = 'sqlite:///:memory:'


# 配置映射
config = {
    'development': DevelopmentConfig,
    'production': ProductionConfig,
    'testing': TestingConfig,
    'default': DevelopmentConfig
}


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
EPOCHS = 22  # LSTM训练轮数
BATCH_SIZE = 16  # 批次大小