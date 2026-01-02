from app import app, db, User
from werkzeug.security import generate_password_hash


def init_database():
    """初始化数据库"""
    with app.app_context():  # 添加应用上下文
        try:
            # 创建所有表
            db.create_all()
            print("✅ 数据库表创建成功")

            # 创建默认管理员用户
            admin_user = User.query.filter_by(username='admin').first()
            if not admin_user:
                admin_user = User(
                    username='admin',
                    email='admin@xxe-detection.com',
                    password_hash=generate_password_hash('admin123'),
                    role='admin'
                )
                db.session.add(admin_user)
                db.session.commit()
                print("✅ 默认管理员用户创建成功: admin/admin123")

            # 创建测试用户
            test_user = User.query.filter_by(username='test').first()
            if not test_user:
                test_user = User(
                    username='test',
                    email='test@xxe-detection.com',
                    password_hash=generate_password_hash('test123'),
                    role='user'
                )
                db.session.add(test_user)
                db.session.commit()
                print("✅ 测试用户创建成功: test/test123")

            print("🎉 数据库初始化完成")

        except Exception as e:
            print(f"❌ 数据库初始化失败: {str(e)}")
            db.session.rollback()  # 回滚事务


if __name__ == '__main__':
    init_database()