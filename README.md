# 基于SVM的XXE漏洞检测系统
> 本项目实现基于SVM支持向量机的XXE漏洞检测，结合Web后端完成可视化检测平台，对XML输入数据进行识别，区分正常XML与XXE恶意载荷，实现漏洞识别与结果展示。

## 项目简介
XXE(XML外部实体注入)是常见Web高危漏洞，攻击者通过构造恶意XML外部实体，读取服务器文件、发起内网请求，造成信息泄露、服务器被攻击风险。
本项目采用**SVM支持向量机算法**，对XML文本做特征提取，完成样本训练，实现对XML数据的XXE漏洞检测。同时搭建Web可视化平台，支持上传/输入XML内容，完成漏洞检测，展示检测结果、混淆矩阵等评估指标。

## 项目目录结构
```
├── .idea/                # IDE配置文件
├── backups/              # 备份文件
├── data/                 # 数据集，存放正常、恶意XXE样本xml数据
├── database/             # 数据库文件
├── instance/             # flask实例缓存目录
├── model/                # 训练好的SVM模型文件
├── src/                  # 核心代码
│   ├── train.py          # SVM模型训练代码
│   ├── predict.py        # 预测检测接口
│   └── ...
├── static/               # web静态资源 js/css/img
├── templates/            # html前端页面模板
├── .gitignore
├── 1.py
├── LSTM_confusion_matrix.png
├── MLP_confusion_matrix.png
```

## 技术栈
- **后端**：Python、Flask
- **机器学习**：scikit‑learn(SVM)、numpy、pandas、特征工程(TF‑IDF)
- **前端**：HTML、CSS、JavaScript
- **数据集**：公开XXE恶意样本 + 正常XML样本混合构建

## 环境依赖
```bash
pip install flask scikit‑learn numpy pandas joblib
```

## 运行步骤
1. 克隆仓库
```bash
git clone https://github.com/xxx/xxx.git
cd xxx
```
2. 准备数据集
将xml样本数据集放入`data`文件夹，恶意XXE样本、正常XML样本分类存放。

3. 训练SVM模型
```bash
python src/train.py
```
训练完成后模型会保存至`model/`目录，输出准确率、混淆矩阵等评估结果。

4. 启动web服务
```bash
python 1.py
```
浏览器访问 `http://127.0.0.1:5000`，进入检测平台。

5. 使用检测功能
- 在页面输入XML文本或者上传XML文件
- 点击检测，系统调用SVM模型判断是否存在XXE漏洞
- 展示检测结果：正常 / 存在XXE漏洞，同时输出置信度

## 模型说明
1. 文本特征：使用TF‑IDF对XML文本向量化
2. 分类器：SVM(SVC)支持向量机
3. 评估指标：准确率、精确率、召回率、F1值、混淆矩阵
4. 输出：保存训练完成的模型文件，直接用于预测，无需重复训练

## 实验效果
训练完成会生成混淆矩阵图片，直观展示模型对恶意样本、正常样本的识别效果。
> 本项目也附带LSTM、MLP模型对比实验图片，可对比不同算法在XXE检测任务上的表现。

## 注意事项
1. 本项目仅用于安全研究学习，禁止用于非法攻击。
2. 数据集质量直接影响SVM检测效果，建议扩充样本数量提升模型泛化能力。
3. web服务默认本地运行，不要直接公网暴露。

## 后续优化方向
- 扩充数据集，增加更多变种XXE载荷
- 优化特征提取方式，提升对抗样本识别能力
- 增加批量文件检测功能
- 增加导出检测报告功能

---

### 简短版（如果你想要更精简的README，适合github首页）
```markdown
# 基于SVM的XXE漏洞检测系统
基于SVM支持向量机实现XML外部实体注入(XXE)漏洞检测，附带Flask可视化Web平台，完成XML样本训练与漏洞识别。

### 技术
Python + Flask + scikit‑learn(SVM) + HTML/JS

### 快速启动
```bash
pip install -r requirements.txt
python src/train.py
python 1.py
```
访问 http://127.0.0.1:5000

> 仅供学习研究，请勿非法使用。

