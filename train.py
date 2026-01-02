from src.data_cleaner import DataCleaner
from src.model_trainer import ModelTrainer


def main():
    # 1. 加载并创建数据集
    cleaner = DataCleaner()
    cleaner.load_data()
    df = cleaner.create_dataset()

    # 2. 训练模型
    trainer = ModelTrainer(df)
    trainer.train_all()  # 一键训练随机森林和LSTM
    print("\n所有模型训练完成！")


if __name__ == "__main__":
    main()