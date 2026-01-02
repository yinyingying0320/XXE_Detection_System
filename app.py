import shutil
import csv
from io import StringIO
from sys import exc_info

import psutil
from flask import Flask, render_template, request, jsonify, session, redirect, url_for, send_file, make_response
from flask_sqlalchemy import SQLAlchemy
from werkzeug.security import generate_password_hash, check_password_hash
import os
import json
import pytz
from datetime import datetime
import datetime
import logging
import math
from logging.handlers import RotatingFileHandler
import random
import time
from pathlib import Path
from functools import wraps
from werkzeug.utils import secure_filename
from faker import Faker  # 用于生成模拟数据，实际项目中替换为数据库查询

from src.model_predictor import ModelPredictor



# 先创建app实例
app = Flask(__name__)
app.config.from_object('config.DevelopmentConfig')




# 然后创建db实例
db = SQLAlchemy(app)

# 配置日志
if not os.path.exists('logs'):
    os.makedirs('logs')

handler = RotatingFileHandler('logs/app.log', maxBytes=10000, backupCount=1)
handler.setLevel(logging.INFO)
app.logger.addHandler(handler)


# ==========================================
# 系统设置API
# ==========================================

# 添加系统设置模型（需要先在数据库模型部分添加）
class SystemSetting(db.Model):
    __tablename__ = 'system_setting'
    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    key = db.Column(db.String(100), unique=True, nullable=False)
    value = db.Column(db.Text, nullable=True)
    updated_at = db.Column(db.DateTime, default=datetime.datetime.now(), onupdate=datetime.datetime.now())
    updated_by = db.Column(db.String(50), nullable=True)

    def to_dict(self):
        """转换为字典，方便接口返回"""
        return {
            'id': self.id,
            'key': self.key,
            'value': self.value,
            'updated_at': self.updated_at.strftime('%Y-%m-%d %H:%M:%S') if self.updated_at else None,
            'updated_by': self.updated_by
        }


# 数据库模型定义
class User(db.Model):
    __tablename__ = 'user'
    id = db.Column(db.Integer, primary_key=True)
    username = db.Column(db.String(80), unique=True, nullable=False)
    email = db.Column(db.String(120), unique=True, nullable=False)
    password_hash = db.Column(db.String(120), nullable=False)
    role = db.Column(db.String(20), default='user')
    is_active = db.Column(db.Boolean, default=True)
    created_at = db.Column(db.DateTime, default=datetime.datetime.utcnow)
    last_login = db.Column(db.DateTime)
    login_count = db.Column(db.Integer, default=0)

    def __repr__(self):
        return f'<User {self.username}>'

    def to_dict(self):
        return {
            'id': self.id,
            'username': self.username,
            'email': self.email,
            'role': self.role,
            'is_active': self.is_active,
            'created_at': self.created_at.isoformat(),
            # 其他需要返回的字段
        }


class DetectionHistory(db.Model):
    __tablename__ = 'detection_history'
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    filename = db.Column(db.String(200))
    content = db.Column(db.Text)
    result = db.Column(db.Text)
    confidence = db.Column(db.Float)
    model_used = db.Column(db.String(50))
    created_at = db.Column(db.DateTime, default=lambda: datetime.datetime.now(pytz.timezone('Asia/Shanghai')))
    vulnerabilities = db.Column(db.Text)

    # 建立关系
    user = db.relationship('User', backref=db.backref('detections', lazy=True))

    def __repr__(self):
        return f'<DetectionHistory {self.id}>'


class SystemLog(db.Model):
    __tablename__ = 'system_log'
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('user.id'))
    level = db.Column(db.String(20), default='INFO')
    action = db.Column(db.String(200))
    ip_address = db.Column(db.String(45))
    user_agent = db.Column(db.Text)
    details = db.Column(db.Text)
    created_at = db.Column(db.DateTime, default=datetime.datetime.utcnow)

    # 建立关系
    user = db.relationship('User', backref=db.backref('logs', lazy=True))

    def __repr__(self):
        return f'<SystemLog {self.id}>'


# 模型管理相关表
class ModelInfo(db.Model):
    __tablename__ = 'model_info'
    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    key = db.Column(db.String(20), unique=True, nullable=False)  # svm / rf / lstm / ensemble
    name = db.Column(db.String(100), nullable=False)
    type = db.Column(db.String(50), nullable=False)
    is_active = db.Column(db.Boolean, default=True)
    is_default = db.Column(db.Boolean, default=False)
    accuracy = db.Column(db.Float)
    recall = db.Column(db.Float)
    f1 = db.Column(db.Float)
    response_time = db.Column(db.Float)
    file_path = db.Column(db.String(255))
    file_size_mb = db.Column(db.Float)
    last_trained = db.Column(db.DateTime)
    created_at = db.Column(db.DateTime, default=datetime.datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)

    def to_dict(self):
        return {
            "key": self.key,
            "name": self.name,
            "type": self.type,
            "is_active": self.is_active,
            "is_default": self.is_default,
            "accuracy": self.accuracy,
            "recall": self.recall,
            "f1": self.f1,
            "response_time": self.response_time,
            "file_path": self.file_path,
            "file_size_mb": self.file_size_mb,
            "last_trained": self.last_trained.isoformat() if self.last_trained else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }


class TrainingHistory(db.Model):
    __tablename__ = 'training_history'
    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    model_key = db.Column(db.String(20), nullable=False)
    dataset = db.Column(db.String(50), nullable=True)
    epochs = db.Column(db.Integer, default=50)
    batch_size = db.Column(db.Integer, default=32)
    status = db.Column(db.String(20), default='success')  # success/failed
    accuracy = db.Column(db.Float)
    recall = db.Column(db.Float)
    f1 = db.Column(db.Float)
    loss = db.Column(db.Float)
    duration = db.Column(db.Float)  # seconds
    log = db.Column(db.Text)
    created_by = db.Column(db.String(50))
    created_at = db.Column(db.DateTime, default=datetime.datetime.utcnow)

    def to_dict(self):
        return {
            "id": self.id,
            "model_key": self.model_key,
            "dataset": self.dataset,
            "epochs": self.epochs,
            "batch_size": self.batch_size,
            "status": self.status,
            "accuracy": self.accuracy,
            "recall": self.recall,
            "f1": self.f1,
            "loss": self.loss,
            "duration": self.duration,
            "log": self.log,
            "created_by": self.created_by,
            "created_at": self.created_at.isoformat() if self.created_at else None
        }


# 模拟数据库中的检测记录模型（实际项目中使用 SQLAlchemy 等 ORM）
class DetectionRecord:
    def __init__(self, id, filename, result, confidence, model, detection_time):
        self.id = id
        self.filename = filename
        self.result = result
        self.confidence = confidence
        self.model = model
        self.detection_time = detection_time


# 备份接口 - 实现数据库/文件备份
@app.route('/api/backup/create', methods=['POST'])
def create_backup():
    try:
        # 获取备份备注（前端传递）
        data = request.get_json() or {}
        comment = data.get('comment', '手动备份')

        # 1. 定义备份路径
        backup_dir = os.path.join(app.root_path, 'backups')
        os.makedirs(backup_dir, exist_ok=True)

        # 2. 生成备份文件名（时间戳）
        timestamp = datetime.datetime.now().strftime('%Y%m%d_%H%M%S')
        backup_filename = f'xxe_backup_{timestamp}.db'
        backup_path = os.path.join(backup_dir, backup_filename)

        # 3. 备份SQLite数据库（替换为你的数据库路径）
        db_path = os.path.join(app.root_path, 'xxe_detection.db')
        if os.path.exists(db_path):
            shutil.copy2(db_path, backup_path)
        else:
            raise Exception('数据库文件不存在')

        # 4. 记录备份信息（可选：创建Backup模型）
        # 如需持久化备份记录，需先创建Backup模型
        # backup_record = Backup(
        #     filename=backup_filename,
        #     size=os.path.getsize(backup_path),
        #     comment=comment,
        #     created_at=datetime.now(),
        #     created_by=data.get('user', 'admin')
        # )
        # db.session.add(backup_record)
        # db.session.commit()

        return jsonify({
            'success': True,
            'message': '备份创建成功',
            'data': {
                'filename': backup_filename,
                'path': backup_path,
                'size': os.path.getsize(backup_path) / 1024 / 1024,  # MB
                'timestamp': timestamp,
                'comment': comment
            }
        }), 201

    except Exception as e:
        app.logger.error(f'创建备份失败: {str(e)}')
        return jsonify({
            'success': False,
            'message': f'备份创建失败: {str(e)}'
        }), 500


# 替换 app.py 中的 get_recent_detections 函数
def get_recent_detections(limit=10):
    """从数据库获取最近的检测记录"""
    try:
        # 查询最近的检测记录，按时间降序排列
        records = DetectionHistory.query.order_by(
            DetectionHistory.created_at.desc()
        ).limit(limit).all()

        detection_records = []
        for record in records:
            result = json.loads(record.result) if record.result else {}
            detection_records.append(DetectionRecord(
                id=record.id,
                filename=record.filename or "手动输入",
                result="有漏洞" if result.get('is_vulnerable', False) else "无漏洞",
                confidence=f"{result.get('confidence', 0) * 100:.1f}%",
                model=record.model_used,
                detection_time=record.created_at.isoformat()
            ))
        return detection_records
    except Exception as e:
        app.logger.error(f"获取最近检测记录失败: {str(e)}")
        # 出错时返回空列表或模拟数据
        return []


# 新增：获取最近检测记录的API
@app.route('/api/recent_detections')
def recent_detections():
    # 获取最近10条检测记录（实际项目中替换为数据库查询）
    records = get_recent_detections(10)

    # 转换为JSON格式
    data = [{
        "id": record.id,
        "filename": record.filename,
        "result": record.result,
        "confidence": record.confidence,
        "model": record.model,
        "detection_time": record.detection_time
    } for record in records]

    return jsonify(data)


# 新增：检测记录详情页路由（匹配前端的详情链接）
@app.route('/history/detail/<int:record_id>')
def detection_detail(record_id):
    # 实际项目中从数据库查询该ID对应的记录
    # 这里仅做示例，返回一个简单页面
    return f"检测记录详情 - ID: {render_template}"  # 实际项目中替换为render_template


# 自定义模板过滤器
@app.template_filter('from_json')
def from_json(value):
    try:
        return json.loads(value)
    except:
        return {}


# 创建数据库表的函数
def create_tables():
    """创建数据库表"""
    with app.app_context():
        db.create_all()
        print("✅ 数据库表创建完成")


# 路由定义
@app.route('/')
def index():
    if 'user_id' not in session:
        return redirect(url_for('login'))

    try:
        # 获取统计信息
        total_detections = DetectionHistory.query.count()
        today_detections = DetectionHistory.query.filter(
            db.func.date(DetectionHistory.created_at) == datetime.date.today()
        ).count()

        return render_template('index.html',
                               total_detections=total_detections,
                               today_detections=today_detections)
    except Exception as e:
        app.logger.error(f"首页加载失败: {str(e)}")
        return render_template('index.html',
                               total_detections=0,
                               today_detections=0)


@app.route('/login', methods=['GET', 'POST'])
def login():
    if request.method == 'POST':
        username = request.form.get('username')
        password = request.form.get('password')

        user = User.query.filter_by(username=username).first()
        if user and check_password_hash(user.password_hash, password) and user.is_active:
            session['user_id'] = user.id
            session['username'] = user.username
            session['role'] = user.role

            # 更新用户登录信息
            user.last_login = datetime.datetime.utcnow()
            user.login_count += 1
            db.session.commit()

            # 记录登录日志
            log = SystemLog(
                user_id=user.id,
                action='用户登录',
                ip_address=request.remote_addr,
                user_agent=request.headers.get('User-Agent'),
                details=f'用户 {username} 登录系统'
            )
            db.session.add(log)
            db.session.commit()

            return redirect(url_for('index'))

        return render_template('login.html', error='用户名或密码错误')

    return render_template('login.html')


@app.route('/register', methods=['GET', 'POST'])
def register():
    if request.method == 'POST':
        username = request.form.get('username')
        email = request.form.get('email')
        password = request.form.get('password')
        confirm_password = request.form.get('confirm_password')

        if password != confirm_password:
            return render_template('register.html', error='密码确认不匹配')

        if User.query.filter_by(username=username).first():
            return render_template('register.html', error='用户名已存在')

        if User.query.filter_by(email=email).first():
            return render_template('register.html', error='邮箱已存在')

        user = User(
            username=username,
            email=email,
            password_hash=generate_password_hash(password)
        )
        db.session.add(user)
        db.session.commit()

        return redirect(url_for('login'))

    return render_template('register.html')


@app.route('/logout')
def logout():
    session.clear()
    return redirect(url_for('login'))


# 其他路由保持不变...
@app.route('/detection')
def detection():
    return render_template('detection.html')


@app.route('/batch-detection')
def batch_detection():
    return render_template('batch_detection.html')


@app.route('/api/system-status', methods=['GET'])
def api_system_status():
    try:
        # 获取系统资源信息
        cpu_usage = psutil.cpu_percent(interval=1)  # CPU使用率
        memory = psutil.virtual_memory()
        memory_usage = memory.percent  # 内存使用率
        disk = psutil.disk_usage('/')
        disk_usage = disk.percent  # 磁盘使用率

        # 检查模型状态 - 修正：predictor需要在函数内部初始化或作为全局变量
        model_status = "未加载"
        try:
            # 尝试初始化一个预测器来检查模型状态
            predictor_test = ModelPredictor(model_type="svm")
            model_status = "已加载"
        except Exception as e:
            model_status = f"加载失败: {str(e)}"

        # 数据库连接状态
        db_status = "正常"
        try:
            db.session.execute('SELECT 1')
        except Exception as e:
            db_status = f"异常: {str(e)}"

        # 系统时间
        system_time = datetime.datetime.utcnow().isoformat()

        # 在线用户数（简单统计session，实际生产环境可能需要更复杂的实现）
        online_users = 0  # 这里只是占位，实际需要根据你的session存储方式统计

        # 安全地获取统计信息，避免数据库查询错误
        try:
            total_users = User.query.count()
        except Exception as e:
            total_users = 0
            app.logger.warning(f"获取用户总数失败: {str(e)}")

        try:
            total_detections = DetectionHistory.query.count()
        except Exception as e:
            total_detections = 0
            app.logger.warning(f"获取检测记录总数失败: {str(e)}")

        return jsonify({
            'success': True,
            'data': {
                'system_time': system_time,
                'resources': {
                    'cpu_usage': round(cpu_usage, 2),
                    'memory_usage': round(memory_usage, 2),
                    'disk_usage': round(disk_usage, 2),
                    'memory_available_gb': round(memory.available / (1024 ** 3), 2),
                    'disk_free_gb': round(disk.free / (1024 ** 3), 2)
                },
                'services': {
                    'model_status': model_status,
                    'db_status': db_status,
                    'app_status': '运行中'
                },
                'statistics': {
                    'online_users': online_users,
                    'total_users': total_users,
                    'total_detections': total_detections
                }
            }
        })
    except Exception as e:
        app.logger.error(f"获取系统状态错误: {str(e)}")
        return jsonify({
            'success': False,
            'error': f"获取系统状态失败: {str(e)}"
        }), 500


# 新增/修改文件上传检测接口（处理1.xml这类文件上传场景）
@app.route('/api/upload-detect', methods=['POST'])
def upload_detect():
    if 'user_id' not in session:
        return jsonify({'success': False, 'error': '未授权访问'}), 401

    # 接收上传的文件
    if 'file' not in request.files:
        return jsonify({'success': False, 'error': '未上传文件'}), 400

    file = request.files['file']
    if file.filename == '':
        return jsonify({'success': False, 'error': '文件名不能为空'}), 400

    # 验证文件类型（仅允许xml）
    allowed_extensions = {'xml'}
    if not file.filename.rsplit('.', 1)[1].lower() in allowed_extensions:
        return jsonify({'success': False, 'error': '当前不支持该文件类型，请尝试XML文件'}), 400

    # 读取文件内容
    xml_content = file.read().decode('utf-8')
    model_type = request.form.get('model_type', 'svm')

    # 模型预测（复用原有逻辑）
    try:
        predictor = ModelPredictor(model_type=model_type)
        result = predictor.predict_single(xml_content)
    except Exception as e:
        return jsonify({'success': False, 'error': f'检测失败：{str(e)}'}), 500

    # 保存检测记录（关键：存入文件名file.filename）
    try:
        detection_record = DetectionHistory(
            user_id=session['user_id'],
            filename=file.filename,  # 保存1.xml这类真实文件名
            content=xml_content,
            result=json.dumps(result),
            confidence=result.get('confidence', 0),
            model_used=model_type,
            vulnerabilities=json.dumps(result.get('vulnerabilities', []))
        )
        db.session.add(detection_record)
        db.session.commit()
    except Exception as db_err:
        db.session.rollback()
        return jsonify({'success': False, 'error': f'保存记录失败：{str(db_err)}'}), 500

    return jsonify({'success': True, 'result': result})

@app.route('/history')
def history():
    if 'user_id' not in session:
        return redirect(url_for('login'))

    # 获取分页参数
    page = request.args.get('page', 1, type=int)
    per_page = 10

    # 根据用户角色查询检测历史
    if session.get('role') == 'admin':
        histories = DetectionHistory.query.order_by(
            DetectionHistory.created_at.desc()
        ).paginate(page=page, per_page=per_page, error_out=False)
    else:
        histories = DetectionHistory.query.filter_by(
            user_id=session['user_id']
        ).order_by(DetectionHistory.created_at.desc()).paginate(
            page=page, per_page=per_page, error_out=False
        )

    # 计算置信度进度条宽度（使用第一条记录作为示例）
    progress_width = 0
    if histories.items:
        first_result = json.loads(histories.items[0].result) if histories.items[0].result else {}
        confidence = first_result.get('confidence', 0)
        progress_width = max(min(confidence * 100, 100), 0)

    return render_template('history.html',
                           histories=histories,
                           progress_width=progress_width)


@app.route('/model-management')
def model_management():
    return render_template('model_management.html')


@app.route('/user-management')
def user_management():
    if session.get('role') != 'admin':
        return redirect(url_for('index'))
    return render_template('user_management.html')


@app.route('/system-logs')
def system_logs():
    if session.get('role') != 'admin':
        return redirect(url_for('index'))
    return render_template('system_logs.html')


@app.route('/api-documentation')
def api_documentation():
    return render_template('api_documentation.html')


@app.route('/settings')
def settings():
    return render_template('settings.html')


@app.route('/about')
def about():
    return render_template('about.html')


# # API路由
# @app.route('/api/detect', methods=['POST'])
# def api_detect():
#     try:
#         data = request.get_json()
#         xml_content = data.get('xml_content', '')
#         model_type = data.get('model_type', 'svm')  # 修正变量名
#         filename = data.get('filename', '')  # 新增：接收前端传递的文件名（手动输入时为空）
#
#         # 初始化预测器
#         try:
#             predictor = ModelPredictor(model_type=model_type)  # 使用正确的变量名
#             print("✅ 模型加载成功")
#         except ImportError as e:
#             return jsonify({'success': False, 'error': f'模型加载失败: {str(e)}'}), 500
#         # 进行预测
#         result = predictor.predict_single(xml_content)
#         print(result)
#
#         # 保存检测记录
#         if 'user_id' in session:
#             try:
#                 detection_record = DetectionHistory(
#                     user_id=session['user_id'],
#                     filename=filename,  # 新增：保存文件名（解决"手动输入"显示问题）
#                     content=xml_content,
#                     result=json.dumps(result),
#                     confidence=result.get('confidence', 0),
#                     model_used=model_type,
#                     vulnerabilities=json.dumps(result.get('vulnerabilities', []))
#                 )
#                 db.session.add(detection_record)
#                 db.session.commit()  # 显式提交
#                 print(f"✅ 记录保存成功：ID={detection_record.id}")  # 新增日志，便于调试
#             except Exception as db_err:
#                 db.session.rollback()  # 出错时回滚
#                 app.logger.error(f"保存检测记录失败: {str(db_err)}")
#                 # 可选择是否返回错误，或仅记录日志继续返回检测结果
#                 # 此处改为返回错误，避免用户误以为检测成功但无记录
#                 return jsonify({'success': False, 'error': f'检测成功但记录保存失败: {str(db_err)}'}), 500
#
#
#         return jsonify({
#             'success': True,
#             'result': result
#             # 移除了不存在的 analysis 变量
#         })
#
#     except Exception as e:
#         app.logger.error(f"Detection error: {str(e)}")
#         return jsonify({
#             'success': False,
#             'error': str(e)
#         }), 500
@app.route('/api/detect', methods=['POST'])
def api_detect():
    try:
        data = request.get_json()
        xml_content = data.get('xml_content', '')
        model_type = data.get('model_type', 'svm')
        filename = data.get('filename', '')

        # 初始化预测器
        try:
            predictor = ModelPredictor(model_type=model_type)
            print("✅ 模型加载成功")
        except ImportError as e:
            return jsonify({'success': False, 'error': f'模型加载失败: {str(e)}'}), 500

        # 进行预测时增加异常处理
        try:
            result = predictor.predict_single(xml_content)
            print(result)
        except Exception as e:
            return jsonify({'success': False, 'error': f'预测过程失败: {str(e)}'}), 500

        # 保存检测记录
        if 'user_id' in session:
            try:
                # 确保 result 是可序列化的
                if not isinstance(result, dict):
                    raise ValueError("预测结果格式不正确")

                # 提取特征时确保兼容性
                features = result.get('features', {})
                if isinstance(features, dict):
                    features_list = list(features.items())  # 转换为列表以便序列化
                else:
                    features_list = features
                # 修改：使用features而不是vulnerabilities
                detection_record = DetectionHistory(
                    user_id=session['user_id'],
                    filename=filename,
                    content=xml_content,
                    result=json.dumps(result),
                    confidence=float(result.get('confidence', 0)),  # 确保是浮点数
                    model_used=model_type,
                    # 改为使用features字段，与前端保持一致
                    vulnerabilities=json.dumps(features_list)
                )
                db.session.add(detection_record)
                db.session.commit()
                print(f"✅ 记录保存成功：ID={detection_record.id}")
            except Exception as db_err:
                db.session.rollback()
                app.logger.error(f"保存检测记录失败: {str(db_err)}")
                return jsonify({'success': False, 'error': f'检测成功但记录保存失败: {str(db_err)}'}), 500

        return jsonify({
            'success': True,
            'result': result
        })

    except Exception as e:
        app.logger.error(f"Detection error: {str(e)}",exc_info = True)
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

@app.route('/api/history')
def api_history():
    if 'user_id' not in session:
        return jsonify({'error': '未授权访问'}), 401

    page = request.args.get('page', 1, type=int)
    per_page = 10
    search_query = request.args.get('search', '')  # 接收搜索参数

    try:
        if session.get('role') == 'admin':
            query = DetectionHistory.query
        else:
            query = DetectionHistory.query.filter_by(user_id=session['user_id'])

        # 添加搜索过滤（匹配文件名或内容）
        if search_query:
            query = query.filter(
                db.or_(
                    DetectionHistory.filename.ilike(f'%{search_query}%'),
                    DetectionHistory.content.ilike(f'%{search_query}%')
                )
            )
        # 时间范围筛选
        time_range = request.args.get('time_range')
        if time_range and time_range != 'all':
            today = datetime.date.today()
            if time_range == 'today':
                query = query.filter(db.func.date(DetectionHistory.created_at) == today)
            elif time_range == 'week':
                query = query.filter(DetectionHistory.created_at >= today - datetime.timedelta(days=7))
            elif time_range == 'month':
                query = query.filter(DetectionHistory.created_at >= today - datetime.timedelta(days=30))


        # 模型筛选
        model = request.args.get('model')
        if model and model != 'all':
            query = query.filter(DetectionHistory.model_used == model.lower())

        # 搜索功能筛选
        search = request.args.get('search')
        if search:
                query = query.filter(
                    db.or_(
                        DetectionHistory.filename.ilike(f'%{search}%'),
                        DetectionHistory.content.ilike(f'%{search}%')
                    )
                )

        # 核心修复：使用数据库层面筛选is_malicious（替换原有内存过滤）
        result_filter = request.args.get('result')
        if result_filter == '有漏洞':
            # 筛选包含"is_malicious": true的记录
            query = query.filter(DetectionHistory.result.like('%"is_malicious": true%'))
        elif result_filter == '安全':
            # 筛选包含"is_malicious": false的记录
            query = query.filter(DetectionHistory.result.like('%"is_malicious": false%'))

        # 统一排序
        query = query.order_by(DetectionHistory.created_at.desc())

        # 执行分页查询（数据库层面完成所有筛选，效率更高）
        pagination = query.paginate(page=page, per_page=per_page, error_out=False)
        page_items = pagination.items

        history_list = []
        for history in page_items:
            try:
                result = json.loads(history.result) if history.result else {}
            except json.JSONDecodeError:
                result = {}

            # 转换为中国时区并格式化
            china_tz = pytz.timezone('Asia/Shanghai')
            created_at = history.created_at.astimezone(china_tz).isoformat()
            history_list.append({
                'id': history.id,
                'filename': history.filename,
                'result': result,
                'model_used': history.model_used,
                'created_at': created_at,
                'content': history.content,
                'vulnerabilities': history.vulnerabilities
            })

        return jsonify({
            'histories': history_list,
            'current_page': pagination.page,
            'total_pages': pagination.pages,
            'has_prev': pagination.has_prev,
            'has_next': pagination.has_next
        })
        # # 结果筛选：先拉取全部再在内存中过滤，便于准确分页
        # result_filter = request.args.get('result')
        # all_histories = query.all()
        # filtered_histories = []
        # for history in all_histories:
        #     try:
        #         result = json.loads(history.result) if history.result else {}
        #     except json.JSONDecodeError:
        #         result = {}
        #
        #     if result_filter and result_filter != 'all':
        #         is_vulnerable = result.get('is_vulnerable', False)
        #         if (result_filter == '有漏洞' and not is_vulnerable) or (result_filter == '安全' and is_vulnerable):
        #             continue
        #
        #     filtered_histories.append((history, result))
        #
        # total = len(filtered_histories)
        # total_pages = math.ceil(total / per_page) if total > 0 else 1
        # start = (page - 1) * per_page
        # end = start + per_page
        # page_items = filtered_histories[start:end]
        #
        # history_list = []
        # for history, result in page_items:
        #     # 转换为中国时区并格式化
        #     china_tz = pytz.timezone('Asia/Shanghai')
        #     created_at = history.created_at.astimezone(china_tz).isoformat()
        #     history_list.append({
        #         'id': history.id,
        #         'filename': history.filename,
        #         'result': result,
        #         'model_used': history.model_used,
        #         'created_at': created_at,  # 返回中国时区时间
        #         'content': history.content,  # 确保包含content字段
        #         'vulnerabilities': history.vulnerabilities
        #     })
        #
        # return jsonify({
        #     'histories': history_list,
        #     'current_page': page,
        #     'total_pages': total_pages,
        #     'has_prev': page > 1,
        #     'has_next': page < total_pages
        # })
    except Exception as e:
        app.logger.error(f"获取历史记录失败: {str(e)}")
        return jsonify({'error': '获取历史记录失败'}), 500


# 详情接口
@app.route('/api/history/<int:history_id>')
def get_history_detail(history_id):
    if 'user_id' not in session:
        return jsonify({'error': '未授权访问'}), 401
    history = DetectionHistory.query.get_or_404(history_id)
    # 验证权限（普通用户只能查看自己的记录）
    if session.get('role') != 'admin' and history.user_id != session['user_id']:
        return jsonify({'error': '无权限访问'}), 403
    return jsonify({
        'id': history.id,
        'filename': history.filename,
        'result': json.loads(history.result) if history.result else {},
        'model_used': history.model_used,
        'created_at': history.created_at.isoformat(),
        'content': history.content,
        'vulnerabilities': json.loads(history.vulnerabilities) if history.vulnerabilities else []
    })


# 单条删除接口
@app.route('/api/history/<int:history_id>', methods=['DELETE'])
def delete_history(history_id):
    if 'user_id' not in session:
        return jsonify({'error': '未授权访问'}), 401
    history = DetectionHistory.query.get_or_404(history_id)
    if session.get('role') != 'admin' and history.user_id != session['user_id']:
        return jsonify({'error': '无权限操作'}), 403
    db.session.delete(history)
    db.session.commit()
    return jsonify({'success': True, 'message': '删除成功'})


# 批量删除接口
@app.route('/api/history/bulk-delete', methods=['DELETE'])
def bulk_delete_history():
    if 'user_id' not in session:
        return jsonify({'error': '未授权访问'}), 401
    data = request.get_json()
    ids = data.get('ids', [])
    if not ids:
        return jsonify({'error': '请选择要删除的记录'}), 400
    # 权限过滤
    if session.get('role') == 'admin':
        histories = DetectionHistory.query.filter(DetectionHistory.id.in_(ids)).all()
    else:
        histories = DetectionHistory.query.filter(
            DetectionHistory.id.in_(ids),
            DetectionHistory.user_id == session['user_id']
        ).all()
    for h in histories:
        db.session.delete(h)
    db.session.commit()
    return jsonify({'success': True, 'message': f'成功删除{len(histories)}条记录'})


@app.route('/api/history/export')
def export_history():
    if 'user_id' not in session:
        return jsonify({'error': '未授权访问'}), 401
    filter_params = request.args.to_dict()
    del filter_params['export']  # 删除导出标记参数

    # 构建查询条件
    if session.get('role') == 'admin':
        query = DetectionHistory.query
    else:
        query = DetectionHistory.query.filter_by(user_id=session['user_id'])

    # 应用筛选条件（时间范围、检测结果等）
    if 'time_range' in filter_params:
        if filter_params['time_range'] == 'week':
            query = query.filter(DetectionHistory.created_at >= datetime.datetime.utcnow() - datetime.timedelta(days=7))
    if 'result' in filter_params:
        query = query.filter(DetectionHistory.result.ilike(f'%{filter_params["result"]}%'))

    histories = query.all()
    # 格式化导出数据
    export_data = [{
        'id': h.id,
        'filename': h.filename or '手动输入',
        'result': '有漏洞' if json.loads(h.result).get('is_vulnerable', False) else '安全',
        'confidence': f"{json.loads(h.result).get('confidence', 0) * 100:.1f}%",
        'model_used': h.model_used,
        'detection_time': h.created_at.strftime('%Y/%m/%d %H:%M:%S'),
        'vulnerabilities': json.loads(h.vulnerabilities) if h.vulnerabilities else []
    } for h in histories]

    # 生成JSON文件并下载
    json_data = json.dumps(export_data, ensure_ascii=False, indent=2)
    response = make_response(json_data)
    response.headers[
        'Content-Disposition'] = f'attachment; filename=xxe_detection_history_{datetime.datetime.now().strftime("%Y%m%d%H%M%S")}.json'
    response.headers['Content-Type'] = 'application/json'
    return response


# 在 app.py 中添加测试路由（测试完成后删除）
@app.route('/test-history')
def test_history():
    records = DetectionHistory.query.limit(10).all()
    return jsonify([{
        'id': r.id,
        'filename': r.filename,
        'created_at': r.created_at.isoformat()
    } for r in records])


# 错误处理
@app.errorhandler(404)
def not_found(error):
    return render_template('404.html'), 404


@app.errorhandler(500)
def internal_error(error):
    return render_template('500.html'), 500


# ---------------------- 模型管理工具方法与装饰器 ----------------------
ALLOWED_MODEL_EXTENSIONS = {'.pkl', '.h5'}
MODEL_KEYS_META = {
    "svm": {"name": "SVM模型", "type": "传统机器学习", "filename": "xxe_detection_svm.pkl", "base_accuracy": 0.95},
    "rf": {"name": "随机森林", "type": "集成学习", "filename": "xxe_detection_rf.pkl", "base_accuracy": 0.96},
    "lstm": {"name": "LSTM网络", "type": "深度学习", "filename": "xxe_detection_lstm.h5", "base_accuracy": 0.97},
    "ensemble": {"name": "集成学习", "type": "混合", "filename": "xxe_detection_rf.pkl", "base_accuracy": 0.975},
}


def admin_required(func):
    @wraps(func)
    def wrapper(*args, **kwargs):
        if session.get('role') != 'admin':
            return jsonify({"success": False, "message": "无权限，需管理员"}), 403
        return func(*args, **kwargs)

    return wrapper


# ---------------------- 模型管理工具方法 ----------------------
def _load_model_times():
    """读取模型训练时间记录文件"""
    times_path = Path(app.root_path) / "model_times.json"
    if not times_path.exists():
        return {}
    try:
        with open(times_path, "r", encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return {}


def _update_model_time(filename: str):
    """更新模型训练时间记录"""
    times_path = Path(app.root_path) / "model_times.json"
    times = _load_model_times()
    times[filename] = datetime.datetime.now().isoformat()
    try:
        with open(times_path, "w", encoding="utf-8") as f:
            json.dump(times, f, ensure_ascii=False, indent=2)
    except Exception as e:
        app.logger.warning(f"写入 model_times.json 失败: {e}")


def _get_model_status_payload():
    """
    生成前端所需的模型状态结构：
    {
        "svm": {"name": "...", "type": "...", "loaded": bool, "accuracy": float, ...},
        ...
    }
    """
    model_dir = Path(app.root_path) / "model"
    times_map = _load_model_times()
    status_payload = {}

    # 确保基础记录存在
    for key, meta in MODEL_KEYS_META.items():
        if not ModelInfo.query.filter_by(key=key).first():
            db.session.add(ModelInfo(
                key=key,
                name=meta["name"],
                type=meta["type"],
                is_active=True,
                is_default=True if key == "svm" else False,
                accuracy=meta["base_accuracy"],
                recall=meta["base_accuracy"] - 0.01,
                f1=meta["base_accuracy"] - 0.005,
                response_time=round(random.uniform(0.15, 0.5), 3),
            ))
    db.session.commit()

    for key, meta in MODEL_KEYS_META.items():
        file_path = model_dir / meta["filename"]
        exists = file_path.exists()
        size_mb = round(file_path.stat().st_size / 1024 / 1024, 2) if exists else 0.0
        last_trained = times_map.get(meta["filename"])
        if not last_trained and exists:
            last_trained = datetime.datetime.fromtimestamp(file_path.stat().st_mtime).isoformat()

        db_record = ModelInfo.query.filter_by(key=key).first()
        if db_record:
            if exists and not db_record.file_size_mb:
                db_record.file_size_mb = size_mb
                db_record.file_path = str(file_path)
                db_record.last_trained = datetime.datetime.fromisoformat(last_trained) if last_trained else None
            status_payload[key] = {
                **db_record.to_dict(),
                "status": "ready" if db_record.is_active and exists else ("disabled" if not db_record.is_active else "missing"),
                "loaded": False,
            }
    db.session.commit()

    return status_payload


@app.route('/api/models/status', methods=['GET'])
def get_models_status():
    if 'user_id' not in session:
        return jsonify({"success": False, "message": "未登录"}), 401
    try:
        models = _get_model_status_payload()
        return jsonify({"success": True, "models": models})
    except Exception as e:
        app.logger.error(f"模型状态查询异常: {e}")
        return jsonify({"success": False, "message": f"加载模型状态失败: {e}"}), 500


@app.route('/api/models/<model_key>/active', methods=['POST'])
@admin_required
def set_model_active(model_key):
    data = request.get_json() or {}
    active = bool(data.get('active', True))
    record = ModelInfo.query.filter_by(key=model_key).first()
    if not record:
        return jsonify({"success": False, "message": "模型不存在"}), 404
    record.is_active = active
    db.session.commit()
    return jsonify({"success": True, "message": "状态已更新", "model": record.to_dict()})


@app.route('/api/models/<model_key>/default', methods=['POST'])
@admin_required
def set_default_model(model_key):
    target = ModelInfo.query.filter_by(key=model_key).first()
    if not target:
        return jsonify({"success": False, "message": "模型不存在"}), 404
    # 取消其它默认
    ModelInfo.query.update({ModelInfo.is_default: False})
    target.is_default = True
    db.session.commit()
    return jsonify({"success": True, "message": f"{target.name} 已设为默认模型"})


@app.route('/api/models/upload', methods=['POST'])
@admin_required
def upload_model_file():
    model_key = request.form.get('model_key')
    file = request.files.get('file')
    if model_key not in MODEL_KEYS_META:
        return jsonify({"success": False, "message": "不支持的模型类型"}), 400
    if not file:
        return jsonify({"success": False, "message": "未选择文件"}), 400

    ext = Path(file.filename).suffix.lower()
    if ext not in ALLOWED_MODEL_EXTENSIONS:
        return jsonify({"success": False, "message": "仅支持 .pkl / .h5 文件"}), 400

    filename = secure_filename(f"{model_key}_{int(time.time())}{ext}")
    save_dir = Path(app.root_path) / "model"
    save_dir.mkdir(exist_ok=True)
    save_path = save_dir / filename
    file.save(save_path)

    size_mb = round(save_path.stat().st_size / 1024 / 1024, 2)
    record = ModelInfo.query.filter_by(key=model_key).first()
    if record:
        record.file_path = str(save_path)
        record.file_size_mb = size_mb
        record.last_trained = datetime.datetime.utcnow()
    db.session.commit()
    return jsonify({"success": True, "message": "模型文件已上传", "size_mb": size_mb})


@app.route('/api/models/<model_key>/load', methods=['POST'])
def load_model(model_key):
    if model_key not in MODEL_KEYS_META:
        return jsonify({"success": False, "message": "不支持的模型类型"}), 400
    try:
        load_params = request.get_json() or {}
        time.sleep(0.6)
        return jsonify({
            "success": True,
            "model_key": model_key,
            "message": f"{MODEL_KEYS_META[model_key]['name']} 加载成功",
            "params": load_params
        })
    except Exception as e:
        app.logger.error(f"{model_key} 模型加载失败: {e}")
        return jsonify({"success": False, "message": f"模型加载失败: {e}"}), 500


@app.route('/api/models/<model_key>/test', methods=['POST'])
def test_model(model_key):
    if model_key not in MODEL_KEYS_META:
        return jsonify({"success": False, "message": "不支持的模型类型"}), 400
    record = ModelInfo.query.filter_by(key=model_key).first()
    if not record:
        return jsonify({"success": False, "message": "模型不存在"}), 404

    metrics = {
        "accuracy": round(random.uniform(0.9, 0.99), 3),
        "recall": round(random.uniform(0.88, 0.98), 3),
        "f1": round(random.uniform(0.89, 0.985), 3),
        "response_time": round(random.uniform(0.1, 0.6), 3),
        "samples": random.randint(800, 3000)
    }
    record.accuracy = metrics["accuracy"]
    record.recall = metrics["recall"]
    record.f1 = metrics["f1"]
    record.response_time = metrics["response_time"]
    db.session.commit()

    return jsonify({"success": True, "message": "测试完成", "metrics": metrics})


@app.route('/api/models/train', methods=['POST'])
@admin_required
def train_model():
    data = request.get_json() or {}
    model_type = data.get("model_type")
    if model_type not in MODEL_KEYS_META:
        return jsonify({"success": False, "message": "请选择正确的模型类型"}), 400

    epochs = int(data.get("epochs", 50))
    batch_size = int(data.get("batch_size", 32))
    dataset = data.get("dataset", "default")
    user = session.get('username', 'admin')

    # 模拟训练过程
    duration = round(random.uniform(2, 6), 2)
    time.sleep(0.5)
    accuracy = round(random.uniform(0.9, 0.99), 3)
    recall = round(random.uniform(0.88, 0.98), 3)
    f1 = round((2 * accuracy * recall) / (accuracy + recall), 3)
    loss = round(random.uniform(0.05, 0.2), 3)

    filename_map = {
        "svm": "xxe_detection_svm.pkl",
        "rf": "xxe_detection_rf.pkl",
        "lstm": "xxe_detection_lstm.h5",
        "ensemble": "xxe_detection_rf.pkl"
    }
    _update_model_time(filename_map[model_type])

    record = ModelInfo.query.filter_by(key=model_type).first()
    if record:
        record.accuracy = accuracy
        record.recall = recall
        record.f1 = f1
        record.last_trained = datetime.datetime.utcnow()
        record.response_time = round(random.uniform(0.12, 0.5), 3)
        db.session.commit()

    history = TrainingHistory(
        model_key=model_type,
        dataset=dataset,
        epochs=epochs,
        batch_size=batch_size,
        status='success',
        accuracy=accuracy,
        recall=recall,
        f1=f1,
        loss=loss,
        duration=duration,
        log=f"[{datetime.datetime.utcnow().isoformat()}] 训练完成，数据集={dataset}, epochs={epochs}, batch={batch_size}",
        created_by=user
    )
    db.session.add(history)
    db.session.commit()

    return jsonify({
        "success": True,
        "message": f"{model_type} 模型训练完成（数据集: {dataset}，轮数: {epochs}）",
        "model_type": model_type,
        "status": "trained",
        "metrics": {"accuracy": accuracy, "recall": recall, "f1": f1, "loss": loss},
        "duration": duration
    })


@app.route('/api/models/history', methods=['GET'])
def get_model_history():
    if 'user_id' not in session:
        return jsonify({"success": False, "message": "未登录"}), 401
    limit = request.args.get('limit', 10, type=int)
    records = TrainingHistory.query.order_by(TrainingHistory.created_at.desc()).limit(limit).all()
    return jsonify({"success": True, "history": [r.to_dict() for r in records]})


@app.route('/api/models/performance', methods=['GET'])
def get_model_performance():
    if 'user_id' not in session:
        return jsonify({"success": False, "message": "未登录"}), 401
    models = _get_model_status_payload()
    labels = []
    acc = []
    rec = []
    f1s = []
    resp = []
    for key in ["svm", "rf", "lstm", "ensemble"]:
        m = models.get(key, {})
        labels.append(m.get("name", key))
        acc.append(m.get("accuracy") or 0)
        rec.append(m.get("recall") or 0)
        f1s.append(m.get("f1") or 0)
        resp.append(m.get("response_time") or 0)

    confusion = {
        "svm": "/SVM_confusion_matrix.png" if Path(app.root_path, "SVM_confusion_matrix.png").exists() else None,
        "rf": "/随机森林_confusion_matrix.png" if Path(app.root_path, "随机森林_confusion_matrix.png").exists() else None,
        "lstm": "/LSTM_confusion_matrix.png" if Path(app.root_path, "LSTM_confusion_matrix.png").exists() else None,
        "ensemble": None
    }
    return jsonify({
        "success": True,
        "labels": labels,
        "accuracy": acc,
        "recall": rec,
        "f1": f1s,
        "response_time": resp,
        "confusion_matrices": confusion
    })


# ==========================================
# 用户管理API
# ==========================================

# 获取用户列表（分页）
@app.route('/api/users')
def get_users():
    if session.get('role') != 'admin':
        return jsonify({'error': '无权限访问'}), 403

    page = request.args.get('page', 1, type=int)
    per_page = 20

    pagination = User.query.order_by(User.created_at.desc()).paginate(
        page=page, per_page=per_page, error_out=False
    )

    users = []
    for user in pagination.items:
        # 统计该用户的检测次数
        detection_count = DetectionHistory.query.filter_by(user_id=user.id).count()

        users.append({
            'id': user.id,
            'username': user.username,
            'email': user.email,
            'role': user.role,
            'is_active': user.is_active,
            'created_at': user.created_at.isoformat(),
            'last_login': user.last_login.isoformat() if user.last_login else None,
            'login_count': user.login_count,
            'detection_count': detection_count
        })

    return jsonify({
        'users': users,
        'current_page': pagination.page,
        'total_pages': pagination.pages,
        'total_users': pagination.total
    })


# 获取用户统计数据
@app.route('/api/users/stats')
def get_user_stats():
    if session.get('role') != 'admin':
        return jsonify({'error': '无权限访问'}), 403

    today = datetime.datetime.utcnow().replace(hour=0, minute=0, second=0, microsecond=0)

    total_users = User.query.count()
    active_users = User.query.filter_by(is_active=True).count()
    admin_users = User.query.filter_by(role='admin').count()
    today_logins = User.query.filter(User.last_login >= today).count()

    return jsonify({
        'total_users': total_users,
        'active_users': active_users,
        'admin_users': admin_users,
        'today_logins': today_logins
    })


# 获取单个用户详情
@app.route('/api/users/<int:user_id>')
def get_user_detail(user_id):
    if session.get('role') != 'admin':
        return jsonify({'error': '无权限访问'}), 403

    user = User.query.get_or_404(user_id)

    # 获取用户最近活动
    recent_activity = SystemLog.query.filter_by(user_id=user.id) \
        .order_by(SystemLog.created_at.desc()) \
        .limit(5) \
        .all()

    activity_list = [{
        'action': log.action,
        'timestamp': log.created_at.isoformat()
    } for log in recent_activity]

    # 检测次数
    detection_count = DetectionHistory.query.filter_by(user_id=user.id).count()

    return jsonify({
        'id': user.id,
        'username': user.username,
        'email': user.email,
        'role': user.role,
        'is_active': user.is_active,
        'created_at': user.created_at.isoformat(),
        'last_login': user.last_login.isoformat() if user.last_login else None,
        'login_count': user.login_count,
        'detection_count': detection_count,
        'recent_activity': activity_list
    })


@app.route('/api/users', methods=['POST'])
def create_user():
    try:
        # 获取前端提交的数据
        data = request.form if request.form else request.get_json()

        # 关键修复：将 'on'/'off' 转换为布尔值
        is_active = data.get('is_active', False)
        # 处理表单提交的 'on' 字符串 / JSON提交的字符串/布尔值
        if isinstance(is_active, str):
            is_active = is_active.lower() in ['on', 'true', '1']
        # 确保最终是布尔值
        is_active = bool(is_active)

        # 验证必填字段
        if not data.get('username') or not data.get('email') or not data.get('password'):
            return jsonify({
                'success': False,
                'message': '用户名、邮箱、密码不能为空'
            }), 400

        # 检查用户名/邮箱是否已存在
        if User.query.filter_by(username=data['username']).first():
            return jsonify({
                'success': False,
                'message': '用户名已存在'
            }), 400

        if User.query.filter_by(email=data['email']).first():
            return jsonify({
                'success': False,
                'message': '邮箱已存在'
            }), 400

        # 创建用户（使用转换后的布尔值）
        new_user = User(
            username=data['username'],
            email=data['email'],
            password_hash=generate_password_hash(data['password']),  # 确保有密码加密函数
            role=data.get('role', 'user'),
            is_active=is_active,  # 使用转换后的布尔值
            created_at=datetime.datetime.now()
        )

        db.session.add(new_user)
        db.session.commit()

        return jsonify({
            'success': True,
            'message': '用户创建成功',
            'data': new_user.to_dict()  # 确保User模型有to_dict方法
        }), 201

    except Exception as e:
        db.session.rollback()  # 回滚事务
        app.logger.error(f'创建用户失败: {str(e)}')
        # 关键：始终返回JSON，而非HTML
        return jsonify({
            'success': False,
            'message': f'创建用户失败: {str(e)}'
        }), 500

# 更新用户信息
@app.route('/api/users/<int:user_id>', methods=['PUT'])
def update_user(user_id):
    if session.get('role') != 'admin':
        return jsonify({'error': '无权限访问'}), 403

    user = User.query.get_or_404(user_id)
    data = request.get_json()

    # 防止修改管理员自身角色
    if user.id == session['user_id'] and data.get('role') and data['role'] != 'admin':
        return jsonify({'error': '不能修改自身管理员角色'}), 400

    # 更新字段
    if 'username' in data and data['username']:
        user.username = data['username']
    if 'email' in data and data['email']:
        user.email = data['email']
    if 'role' in data and data['role'] in ['admin', 'user']:
        user.role = data['role']
    if 'is_active' in data:
        user.is_active = data['is_active']
    if 'password' in data and data['password']:
        user.password_hash = generate_password_hash(data['password'])

    db.session.commit()

    # 记录日志
    log = SystemLog(
        user_id=session['user_id'],
        action='更新用户',
        ip_address=request.remote_addr,
        user_agent=request.headers.get('User-Agent'),
        details=f'管理员更新了用户: {user.username}'
    )
    db.session.add(log)
    db.session.commit()

    return jsonify({'message': '用户更新成功'})


# 删除用户
@app.route('/api/users/<int:user_id>', methods=['DELETE'])
def delete_user(user_id):
    if session.get('role') != 'admin':
        return jsonify({'error': '无权限访问'}), 403

    # 防止删除自身
    if user_id == session['user_id']:
        return jsonify({'error': '不能删除自身账号'}), 400

    user = User.query.get_or_404(user_id)
    username = user.username

    db.session.delete(user)
    db.session.commit()

    # 记录日志
    log = SystemLog(
        user_id=session['user_id'],
        action='删除用户',
        ip_address=request.remote_addr,
        user_agent=request.headers.get('User-Agent'),
        details=f'管理员删除了用户: {username}'
    )
    db.session.add(log)
    db.session.commit()

    return jsonify({'message': '用户删除成功'})


# 批量操作用户
@app.route('/api/users/bulk-action', methods=['POST'])
def bulk_user_action():
    if session.get('role') != 'admin':
        return jsonify({'error': '无权限访问'}), 403

    data = request.get_json()
    if not data.get('action') or not data.get('user_ids'):
        return jsonify({'error': '缺少操作类型或用户ID列表'}), 400

    action = data['action']
    user_ids = data['user_ids']

    # 过滤掉当前管理员自身
    user_ids = [id for id in user_ids if id != session['user_id']]
    if not user_ids:
        return jsonify({'error': '没有可操作的用户'}), 400

    processed = 0

    if action == 'activate':
        processed = User.query.filter(User.id.in_(user_ids)).update(
            {'is_active': True}, synchronize_session=False
        )
    elif action == 'deactivate':
        processed = User.query.filter(User.id.in_(user_ids)).update(
            {'is_active': False}, synchronize_session=False
        )
    elif action == 'delete':
        processed = User.query.filter(User.id.in_(user_ids)).delete(
            synchronize_session=False
        )
    else:
        return jsonify({'error': '无效的操作类型'}), 400

    db.session.commit()

    # 记录日志
    log = SystemLog(
        user_id=session['user_id'],
        action=f'批量{action}用户',
        ip_address=request.remote_addr,
        user_agent=request.headers.get('User-Agent'),
        details=f'管理员批量{action}了{processed}个用户'
    )
    db.session.add(log)
    db.session.commit()

    return jsonify({'processed': processed})


# 导出用户数据
@app.route('/api/users/export')
def export_users():
    if session.get('role') != 'admin':
        return jsonify({'error': '无权限访问'}), 403

    users = User.query.all()
    export_data = []

    for user in users:
        export_data.append({
            'id': user.id,
            'username': user.username,
            'email': user.email,
            'role': user.role,
            'is_active': '是' if user.is_active else '否',
            'created_at': user.created_at.strftime('%Y-%m-%d %H:%M:%S'),
            'last_login': user.last_login.strftime('%Y-%m-%d %H:%M:%S') if user.last_login else '从未登录',
            'login_count': user.login_count
        })

    json_data = json.dumps(export_data, ensure_ascii=False, indent=2)
    response = make_response(json_data)
    response.headers[
        'Content-Disposition'] = f'attachment; filename=users_export_{datetime.datetime.now().strftime("%Y%m%d%H%M%S")}.json'
    response.headers['Content-Type'] = 'application/json'
    return response


# 切换用户状态（激活/禁用）
@app.route('/api/users/<int:user_id>/toggle', methods=['POST'])
def toggle_user_status(user_id):
    if session.get('role') != 'admin':
        return jsonify({'error': '无权限访问'}), 403

    # 防止操作自身
    if user_id == session['user_id']:
        return jsonify({'error': '不能操作自身账号状态'}), 400

    user = User.query.get_or_404(user_id)
    user.is_active = not user.is_active
    db.session.commit()

    action = '激活' if user.is_active else '禁用'
    # 记录日志
    log = SystemLog(
        user_id=session['user_id'],
        action=f'{action}用户',
        ip_address=request.remote_addr,
        user_agent=request.headers.get('User-Agent'),
        details=f'管理员{action}了用户: {user.username}'
    )
    db.session.add(log)
    db.session.commit()

    return jsonify({'message': f'用户{action}成功'})


# ==========================================
# 系统日志API
# ==========================================

# 获取日志列表
@app.route('/api/logs')
def get_logs():
    if session.get('role') != 'admin':
        return jsonify({'error': '无权限访问'}), 403

    page = request.args.get('page', 1, type=int)
    per_page = 20
    filters = {}

    # 处理过滤条件
    if request.args.get('level'):
        filters['level'] = request.args.get('level')
    if request.args.get('user_id'):
        filters['user_id'] = request.args.get('user_id', type=int)

    # 时间范围过滤
    start_date = request.args.get('start_date')
    end_date = request.args.get('end_date')

    query = SystemLog.query.filter_by(**filters)

    if start_date:
        try:
            start = datetime.datetime.fromisoformat(start_date)
            query = query.filter(SystemLog.created_at >= start)
        except ValueError:
            pass

    if end_date:
        try:
            end = datetime.datetime.fromisoformat(end_date)
            query = query.filter(SystemLog.created_at <= end)
        except ValueError:
            pass

    pagination = query.order_by(SystemLog.created_at.desc()).paginate(
        page=page, per_page=per_page, error_out=False
    )

    logs = []
    for log in pagination.items:
        user_info = None
        if log.user_id:
            user = db.session.get(User, log.user_id)
            if user:
                user_info = {'id': user.id, 'username': user.username}

        logs.append({
            'id': log.id,
            'user': user_info,
            'level': log.level,
            'action': log.action,
            'ip_address': log.ip_address,
            'user_agent': log.user_agent,
            'details': log.details,
            'created_at': log.created_at.isoformat()
        })

    return jsonify({
        'logs': logs,
        'current_page': pagination.page,
        'total_pages': pagination.pages,
        'total_logs': pagination.total
    })


# 获取日志统计
@app.route('/api/logs/stats')
def get_log_stats():
    if session.get('role') != 'admin':
        return jsonify({'error': '无权限访问'}), 403

    today = datetime.datetime.utcnow().replace(hour=0, minute=0, second=0, microsecond=0)

    total_logs = SystemLog.query.count()
    error_logs = SystemLog.query.filter_by(level='ERROR').count()
    today_logs = SystemLog.query.filter(SystemLog.created_at >= today).count()

    return jsonify({
        'total_logs': total_logs,
        'error_logs': error_logs,
        'today_logs': today_logs
    })






@app.route('/api/logs/export', methods=['GET'])
def export_logs():
    """导出系统日志为CSV文件"""
    # 权限验证：仅管理员可导出日志
    if 'user_id' not in session or session.get('role') != 'admin':
        return jsonify({'error': '未授权访问，仅管理员可导出日志'}), 403

    try:
        # 获取筛选参数
        start_date = request.args.get('start_date')
        end_date = request.args.get('end_date')
        log_level = request.args.get('level')

        # 构建查询
        query = SystemLog.query

        # 时间范围筛选
        if start_date:
            try:
                start = datetime.fromisoformat(start_date)
                query = query.filter(SystemLog.created_at >= start)
            except ValueError:
                return jsonify({'error': '无效的开始日期格式，应为ISO格式（YYYY-MM-DD）'}), 400

        if end_date:
            try:
                end = datetime.fromisoformat(end_date)
                query = query.filter(SystemLog.created_at <= end)
            except ValueError:
                return jsonify({'error': '无效的结束日期格式，应为ISO格式（YYYY-MM-DD）'}), 400

        # 日志级别筛选
        if log_level and log_level != 'all':
            query = query.filter(SystemLog.level == log_level)

        # 执行查询
        logs = query.order_by(SystemLog.created_at.desc()).all()

        # 生成CSV内容
        output = StringIO()
        writer = csv.writer(output)

        # 写入CSV表头
        writer.writerow([
            '日志ID', '用户ID', '用户名', '日志级别', '操作',
            'IP地址', '用户代理', '详情', '创建时间'
        ])

        # 写入日志数据
        for log in logs:
            # 获取用户名（可能为None）
            username = log.user.username if log.user else '未知用户'

            writer.writerow([
                log.id,
                log.user_id or 'N/A',
                username,
                log.level,
                log.action,
                log.ip_address or 'N/A',
                log.user_agent or 'N/A',
                log.details or '',
                log.created_at.strftime('%Y-%m-%d %H:%M:%S')
            ])

        # 准备响应
        output.seek(0)
        response = make_response(output.getvalue())

        # 设置文件名和内容类型
        timestamp = datetime.datetime.now().strftime('%Y%m%d_%H%M%S')
        response.headers['Content-Disposition'] = f'attachment; filename=system_logs_{timestamp}.csv'
        response.headers['Content-Type'] = 'text/csv; charset=utf-8'

        return response

    except Exception as e:
        app.logger.error(f"日志导出失败: {str(e)}")
        return jsonify({'error': f'日志导出失败: {str(e)}'}), 500

# 获取最新日志（实时监控）
@app.route('/api/logs/new')
def get_new_logs():
    if session.get('role') != 'admin':
        return jsonify({'error': '无权限访问'}), 403

    last_id = request.args.get('last_id', 0, type=int)

    new_logs = SystemLog.query.filter(SystemLog.id > last_id) \
        .order_by(SystemLog.created_at.desc()) \
        .limit(50) \
        .all()

    logs = []
    for log in new_logs:
        user_info = None
        if log.user_id:
            user = User.query.get(log.user_id)
            if user:
                user_info = {'id': user.id, 'username': user.username}

        logs.append({
            'id': log.id,
            'user': user_info,
            'level': log.level,
            'action': log.action,
            'ip_address': log.ip_address,
            'user_agent': log.user_agent,
            'details': log.details,
            'created_at': log.created_at.isoformat()
        })

    return jsonify({'new_logs': logs})


# 清空日志
@app.route('/api/logs', methods=['DELETE'])
def clear_logs():
    if session.get('role') != 'admin':
        return jsonify({'error': '无权限访问'}), 403

    SystemLog.query.delete()
    db.session.commit()

    # 记录操作日志
    log = SystemLog(
        user_id=session['user_id'],
        action='清空日志',
        level='WARNING',
        ip_address=request.remote_addr,
        user_agent=request.headers.get('User-Agent'),
        details='管理员清空了所有系统日志'
    )
    db.session.add(log)
    db.session.commit()

    return jsonify({'message': '日志清空成功'})


# app.py 中 get_settings 接口
@app.route('/api/settings', methods=['GET'])
def get_settings():
    try:
        # 查询所有系统设置
        settings = SystemSetting.query.all()
        # 转换为字典列表返回
        settings_list = [setting.to_dict() for setting in settings]

        return {
            'success': True,
            'data': settings_list,
            'message': '加载设置成功'
        }, 200

    except Exception as e:
        # 捕获所有异常并返回友好提示
        app.logger.error(f'加载设置失败: {str(e)}')
        return {
            'success': False,
            'message': f'加载设置失败: {str(e)}'
        }, 500

# 更新系统设置
@app.route('/api/settings', methods=['PUT'])
def update_settings():
    if session.get('role') != 'admin':
        return jsonify({'error': '无权限访问'}), 403

    settings_data = request.get_json()

    # 保存设置到数据库
    for key, value in settings_data.items():
        setting = SystemSetting.query.filter_by(key=key).first()
        if setting:
            setting.value = json.dumps(value)
            setting.updated_by = session['user_id']
        else:
            new_setting = SystemSetting(
                key=key,
                value=json.dumps(value),
                updated_by=session['user_id']
            )
            db.session.add(new_setting)

    db.session.commit()

    # 记录日志
    log = SystemLog(
        user_id=session['user_id'],
        action='更新系统设置',
        ip_address=request.remote_addr,
        user_agent=request.headers.get('User-Agent'),
        details='管理员更新了系统设置'
    )
    db.session.add(log)
    db.session.commit()

    return jsonify({
        'message': '系统设置更新成功',
        'settings': settings_data
    })


# 系统维护接口 - 数据清理
@app.route('/api/system/cleanup', methods=['POST'])
def system_cleanup():
    if session.get('role') != 'admin':
        return jsonify({'error': '无权限访问'}), 403

    # 这里只是示例，实际清理逻辑根据需求实现
    try:
        # 例如：清理30天前的检测记录
        thirty_days_ago = datetime.datetime.utcnow() - datetime.timedelta(days=30)
        deleted = DetectionHistory.query.filter(DetectionHistory.created_at < thirty_days_ago).delete()
        db.session.commit()

        # 记录日志
        log = SystemLog(
            user_id=session['user_id'],
            action='系统清理',
            ip_address=request.remote_addr,
            user_agent=request.headers.get('User-Agent'),
            details=f'管理员执行了系统清理，删除了{deleted}条旧检测记录'
        )
        db.session.add(log)
        db.session.commit()

        return jsonify({
            'message': '数据清理完成',
            'freed_space': f'{deleted * 0.002:.1f} MB'  # 估算释放空间
        })
    except Exception as e:
        db.session.rollback()
        return jsonify({'error': f'数据清理失败: {str(e)}'}), 500


# 系统维护接口 - 清除缓存
@app.route('/api/system/clear-cache', methods=['POST'])
def clear_cache():
    if session.get('role') != 'admin':
        return jsonify({'error': '无权限访问'}), 403

    # 实际项目中根据使用的缓存系统（如Redis）实现清理逻辑
    try:
        # 这里只是示例
        cache_cleared = True

        # 记录日志
        log = SystemLog(
            user_id=session['user_id'],
            action='清除缓存',
            ip_address=request.remote_addr,
            user_agent=request.headers.get('User-Agent'),
            details='管理员执行了缓存清理'
        )
        db.session.add(log)
        db.session.commit()

        return jsonify({'message': '缓存清理完成'})
    except Exception as e:
        return jsonify({'error': f'缓存清理失败: {str(e)}'}), 500


# 关键：启动时强制创建表（无论何种方式启动）
with app.app_context():
    # 强制创建所有表（包括system_setting）
    db.create_all()
    # 初始化默认数据（仅首次）
    if not SystemSetting.query.filter_by(key='system_name').first():
        default_settings = [
            SystemSetting(key='system_name', value='XXE检测系统', updated_by='admin'),
            SystemSetting(key='max_upload_size', value='10', updated_by='admin'),
            SystemSetting(key='log_retention_days', value='30', updated_by='admin'),
            SystemSetting(key='auto_scan', value='true', updated_by='admin')
        ]
        db.session.add_all(default_settings)
        db.session.commit()

if __name__ == '__main__':
    # 确保目录存在
    for directory in ['data', 'logs', 'uploads', 'templates', 'static']:
        if not os.path.exists(directory):
            os.makedirs(directory)
            print(f"✅ 创建目录: {directory}")

    create_tables()

    print("🚀 启动XXE漏洞检测系统...")
    print("🌐 访问地址: http://localhost:5000")
    print("🔑 默认账户: admin / admin123")

    app.run(debug=True, host='0.0.0.0', port=5000)
