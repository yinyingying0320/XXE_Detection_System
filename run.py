#!/usr/bin/env python3
"""
XXE漏洞检测系统启动脚本
"""

import os
import sys
import subprocess


def check_dependencies():
    """检查依赖是否安装"""
    try:
        import flask
        import sklearn
        import tensorflow
        import pandas
        print("✅ 所有依赖包已安装")
        return True
    except ImportError as e:
        print(f"❌ 缺少依赖包: {e}")
        return False


def setup_environment():
    """设置环境"""
    # 创建必要目录
    directories = ['database', 'logs', 'uploads', 'backups']
    for directory in directories:
        if not os.path.exists(directory):
            os.makedirs(directory)
            print(f"✅ 创建目录: {directory}")

    # 检查模型文件
    model_files = [
        'model/xxe_detection_svm.pkl',
        'model/xxe_detection_rf.pkl',
        'model/xxe_detection_lstm.h5',
        'model/tfidf_vectorizer.pkl',
        'model/scaler.pkl',
        'model/tokenizer.pkl'
    ]

    missing_models = []
    for model_file in model_files:
        if not os.path.exists(model_file):
            missing_models.append(model_file)

    if missing_models:
        print("⚠️  缺少模型文件:")
        for model in missing_models:
            print(f"   - {model}")
        print("请确保所有模型文件已放置在 model/ 目录下")
        return False

    print("✅ 环境检查完成")
    return True


def main():
    """主函数"""
    print("🚀 XXE漏洞检测系统启动器")
    print("=" * 50)

    # 检查依赖
    if not check_dependencies():
        print("请先安装依赖: pip install -r requirements.txt")
        return

    # 设置环境
    if not setup_environment():
        return

    # # 初始化数据库
    # print("📊 初始化数据库...")
    # try:
    #     from database.init_db import init_database
    #     init_database()
    # except Exception as e:
    #     print(f"❌ 数据库初始化失败: {e}")
    #     return

    # 启动应用
    print("🌐 启动Web应用...")
    print("访问地址: http://localhost:5000")
    print("默认账户: admin / admin123")
    print("按 Ctrl+C 停止服务")

    try:
        from app import app
        app.run(debug=True, host='0.0.0.0', port=5000)
    except KeyboardInterrupt:
        print("\n👋 服务已停止")
    except Exception as e:
        print(f"❌ 启动失败: {e}")


if __name__ == '__main__':
    main()