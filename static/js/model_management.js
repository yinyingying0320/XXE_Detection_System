// 模型管理功能 - 性能优化版
class ModelManagement {
    constructor() {
        this.models = {};
        this.performanceChart = null;
        this.responseChart = null;
        this.isLoading = false; // 防止重复请求
        this.debounceTimer = null; // 防抖定时器
        this.performanceData = null;
        this.uploadTargetModel = null;
        this.init();
    }

    getModelDefinitions() {
        return [
            { key: 'svm', name: 'SVM模型', icon: 'fas fa-project-diagram', color: 'primary', type: '传统机器学习' },
            { key: 'rf', name: '随机森林', icon: 'fas fa-tree', color: 'success', type: '集成学习' },
            { key: 'lstm', name: 'LSTM网络', icon: 'fas fa-network-wired', color: 'info', type: '深度学习' },
            { key: 'ensemble', name: '集成学习', icon: 'fas fa-layer-group', color: 'warning', type: '混合' }
        ];
    }

    init() {
        // 使用requestIdleCallback延迟初始化非关键代码
        if ('requestIdleCallback' in window) {
            requestIdleCallback(() => {
                try {
                    this.initializeEventListeners();
                    this.initializePerformanceChart();
                    this.loadModelsStatus();
                } catch (error) {
                    console.error('ModelManagement初始化失败:', error);
                    this.showFallbackAlert('模型管理初始化失败', 'danger');
                }
            }, { timeout: 2000 });
        } else {
            // 降级方案
            setTimeout(() => this.safeInit(), 500);
        }
    }

    async loadPerformanceData() {
        try {
            const res = await fetch('/api/models/performance');
            const data = await res.json();
            if (!res.ok || !data.success) throw new Error(data.message || '加载性能数据失败');
            this.performanceData = data;
            this.updatePerformanceChart();
        } catch (error) {
            console.error('加载性能数据失败:', error);
        }
    }

    async loadTrainingHistory() {
        try {
            const res = await fetch('/api/models/history?limit=20');
            const data = await res.json();
            if (!res.ok || !data.success) throw new Error(data.message || '加载训练历史失败');
            this.renderTrainingHistory(data.history || []);
        } catch (error) {
            console.error('加载训练历史失败:', error);
        }
    }

    renderTrainingHistory(history) {
        const tbody = document.getElementById('training-history');
        if (!tbody) return;
        const fragment = document.createDocumentFragment();
        const wrapper = document.createElement('tbody');
        wrapper.innerHTML = (history || []).map(item => `
            <tr>
                <td>${item.created_at ? new Date(item.created_at).toLocaleString() : '-'}</td>
                <td>${item.model_key?.toUpperCase() || '-'}</td>
                <td>${item.dataset || '-'}</td>
                <td>${item.epochs || '-'}</td>
                <td>${item.batch_size || '-'}</td>
                <td>${item.accuracy ? (item.accuracy * 100).toFixed(1) + '%' : '-'}</td>
                <td>${item.recall ? (item.recall * 100).toFixed(1) + '%' : '-'}</td>
                <td>${item.f1 ? (item.f1 * 100).toFixed(1) + '%' : '-'}</td>
                <td>${item.duration || '-'}</td>
                <td><span class="badge bg-${item.status === 'success' ? 'success' : 'danger'}">${item.status || ''}</span></td>
            </tr>
        `).join('');
        while (wrapper.firstChild) fragment.appendChild(wrapper.firstChild);
        tbody.innerHTML = '';
        tbody.appendChild(fragment);
    }

    safeInit() {
        try {
            this.initializeEventListeners();
            this.initializePerformanceChart();
            this.loadModelsStatus();
        } catch (error) {
            console.error('ModelManagement初始化失败:', error);
            this.showFallbackAlert('模型管理初始化失败', 'danger');
        }
    }

    // 初始化事件监听 - 优化事件委托
    initializeEventListeners() {
        // 使用事件委托减少监听器数量
        document.addEventListener('click', (e) => {
            if (e.target.closest('#refresh-models')) {
                this.loadModelsStatus();
            } else if (e.target.closest('#train-model')) {
                this.openTrainingModal();
            } else if (e.target.closest('.load-model')) {
                const modelKey = e.target.closest('.load-model').dataset.model;
                this.loadModel(modelKey);
            } else if (e.target.closest('.test-model')) {
                const modelKey = e.target.closest('.test-model').dataset.model;
                this.testModel(modelKey);
            } else if (e.target.closest('.retrain-model')) {
                const modelKey = e.target.closest('.retrain-model').dataset.model;
                this.retrainModel(modelKey);
            } else if (e.target.closest('.toggle-active')) {
                const modelKey = e.target.closest('.toggle-active').dataset.model;
                const active = e.target.closest('.toggle-active').dataset.active === 'true';
                this.toggleActive(modelKey, !active);
            } else if (e.target.closest('.set-default')) {
                const modelKey = e.target.closest('.set-default').dataset.model;
                this.setDefault(modelKey);
            } else if (e.target.closest('.upload-model')) {
                const modelKey = e.target.closest('.upload-model').dataset.model;
                this.openUpload(modelKey);
            }
        });

        // 表单提交事件
        const trainingForm = document.getElementById('training-form');
        if (trainingForm) {
            trainingForm.addEventListener('submit', (e) => {
                e.preventDefault();
                this.startTraining();
            });
        }

        // 防抖处理滑块输入
        const validationSlider = document.querySelector('input[name="validation_split"]');
        if (validationSlider) {
            validationSlider.addEventListener('input', (e) => {
                clearTimeout(this.debounceTimer);
                this.debounceTimer = setTimeout(() => {
                    const valueDisplay = document.getElementById('validation-value');
                    if (valueDisplay) {
                        valueDisplay.textContent = Math.round(e.target.value * 100) + '%';
                    }
                }, 100); // 100ms防抖
            });
        }

        // 模型类型选择变更
        const modelSelect = document.querySelector('select[name="model_type"]');
        if (modelSelect) {
            modelSelect.addEventListener('change', (e) => {
                this.updateTrainingParameters(e.target.value);
            });
        }

        // 上传文件监听
        const uploadInput = document.getElementById('upload-model-file');
        if (uploadInput) {
            uploadInput.addEventListener('change', (e) => {
                if (e.target.files && e.target.files[0] && this.uploadTargetModel) {
                    this.uploadModelFile(this.uploadTargetModel, e.target.files[0]);
                }
                e.target.value = '';
            });
        }
    }

    // 加载模型状态 - 防止重复请求
    async loadModelsStatus() {
        if (this.isLoading) return;
        this.isLoading = true;

        try {
            // 添加请求超时处理
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 10000); // 10秒超时

            const response = await fetch('/api/models/status', {
                signal: controller.signal,
                headers: { 'Cache-Control': 'no-cache' }
            });

            clearTimeout(timeoutId);
            if (!response.ok) throw new Error(`HTTP错误! 状态码: ${response.status}`);

            const data = await response.json();
            this.models = data.models || {};

            // 使用DocumentFragment减少DOM重绘
            this.renderModelsStatus();
            this.renderModelsDetail();

            await this.loadPerformanceData();
            await this.loadTrainingHistory();

        } catch (error) {
            console.error('加载模型状态失败:', error);
            this.showFallbackAlert(`加载模型状态失败: ${error.message}`, 'danger');
        } finally {
            this.isLoading = false;
        }
    }

    // 初始化图表 - 内存优化
    initializePerformanceChart() {
        try {
            const ctx = document.getElementById('model-performance-chart');
            const responseCtx = document.getElementById('model-response-chart');
            if (!ctx || typeof Chart === 'undefined') return;

            if (this.performanceChart) this.performanceChart.destroy();
            if (this.responseChart) this.responseChart.destroy();

            this.performanceChart = new Chart(ctx, {
                type: 'bar',
                data: { labels: [], datasets: [] },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    animation: false,
                    scales: {
                        y: {
                            beginAtZero: true,
                            max: 1.0,
                            ticks: { callback: (value) => (value * 100) + '%' }
                        }
                    },
                    plugins: { legend: { display: true } }
                }
            });

            if (responseCtx) {
                this.responseChart = new Chart(responseCtx, {
                    type: 'line',
                    data: { labels: [], datasets: [] },
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        animation: false,
                        plugins: { legend: { display: true } },
                        scales: {
                            y: { beginAtZero: true, title: { display: true, text: '推理时间(s)' } }
                        }
                    }
                });
            }
        } catch (error) {
            console.error('初始化性能图表失败:', error);
        }
    }

    // 打开训练模态框 - 兼容处理
    openTrainingModal() {
        try {
            const modalEl = document.getElementById('trainingModal');
            if (!modalEl) {
                this.showFallbackAlert('训练模态框未找到', 'danger');
                return;
            }

            // 兼容Bootstrap加载失败的情况
            if (typeof bootstrap !== 'undefined' && bootstrap.Modal) {
                const modal = new bootstrap.Modal(modalEl);
                modal.show();
            } else {
                // 降级显示
                modalEl.style.display = 'block';
                modalEl.style.position = 'fixed';
                modalEl.style.top = '50%';
                modalEl.style.left = '50%';
                modalEl.style.transform = 'translate(-50%, -50%)';
                modalEl.style.zIndex = '9999';
            }
        } catch (error) {
            console.error('打开训练模态框失败:', error);
            this.showFallbackAlert('打开训练模态框失败', 'danger');
        }
    }

    // 通用提示框 - 兼容Bootstrap加载失败
    showFallbackAlert(message, type = 'info', duration = 3000) {
        // 如果有XXEDetection的alert则优先使用
        if (window.XXEDetection?.ui?.showAlert) {
            window.XXEDetection.ui.showAlert(message, type, duration);
            return;
        }

        // 降级实现
        const alertId = `fallback-alert-${Date.now()}`;
        const alertHtml = `
            <div id="${alertId}" class="alert alert-${type} fixed-top m-3" style="z-index: 9999; max-width: 500px;">
                ${message}
                <button type="button" class="btn-close float-end" onclick="document.getElementById('${alertId}').remove()"></button>
            </div>
        `;

        // 避免重复添加
        document.querySelectorAll('.alert.fixed-top').forEach(el => el.remove());
        document.body.insertAdjacentHTML('afterbegin', alertHtml);

        // 自动关闭
        setTimeout(() => {
            const alert = document.getElementById(alertId);
            if (alert) alert.remove();
        }, duration);
    }

    // 其他方法保持不变，但添加性能优化：
    // 1. 使用DocumentFragment减少DOM操作
    // 2. 防抖处理高频事件
    // 3. 延迟非关键渲染

    renderModelsStatus() {
        try {
            const container = document.getElementById('models-status');
            if (!container) return;

            const models = this.getModelDefinitions();

            // 使用DocumentFragment减少重绘
            const fragment = document.createDocumentFragment();
            const wrapper = document.createElement('div');

            wrapper.innerHTML = models.map(model => {
                const modelData = this.models[model.key] || {};
                const isActive = modelData.is_active !== false && modelData.status !== 'disabled';
                const isDefault = modelData.is_default;
                const accuracy = modelData.accuracy ? (modelData.accuracy * 100).toFixed(1) + '%' : 'N/A';
                const response = modelData.response_time ? `${modelData.response_time}s` : 'N/A';

                return `
                    <div class="col-xl-3 col-md-6 mb-4">
                        <div class="card border-left-${model.color} shadow h-100 py-2">
                            <div class="card-body">
                                <div class="row no-gutters align-items-center">
                                    <div class="col mr-2">
                                        <div class="text-xs font-weight-bold text-${model.color} text-uppercase mb-1">
                                            ${model.name}
                                        </div>
                                        <div class="h5 mb-0 font-weight-bold text-gray-800">${accuracy}</div>
                                        <div class="mt-2 d-flex gap-2 align-items-center flex-wrap">
                                            <span class="badge bg-${isActive ? 'success' : 'secondary'}">
                                                <i class="fas fa-${isActive ? 'check' : 'ban'} me-1"></i>
                                                ${isActive ? '已启用' : '已禁用'}
                                            </span>
                                            ${isDefault ? '<span class="badge bg-info text-dark"><i class="fas fa-star me-1"></i>默认</span>' : ''}
                                            <span class="badge bg-light text-muted"><i class="fas fa-tachometer-alt me-1"></i>${response}</span>
                                        </div>
                                    </div>
                                    <div class="col-auto">
                                        <i class="${model.icon} fa-2x text-gray-300"></i>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                `;
            }).join('');

            // 一次性替换内容
            while (wrapper.firstChild) {
                fragment.appendChild(wrapper.firstChild);
            }
            container.innerHTML = '';
            container.appendChild(fragment);

        } catch (error) {
            console.error('渲染模型状态失败:', error);
        }
    }

    renderModelsDetail() {
        try {
            const tbody = document.getElementById('models-detail');
            if (!tbody) return;

            const fragment = document.createDocumentFragment();
            const wrapper = document.createElement('tbody');

            const models = this.getModelDefinitions();
            wrapper.innerHTML = models.map(model => {
                const data = this.models[model.key] || {};
                const accuracy = data.accuracy ? `${(data.accuracy * 100).toFixed(1)}%` : 'N/A';
                const recall = data.recall ? `${(data.recall * 100).toFixed(1)}%` : 'N/A';
                const f1 = data.f1 ? `${(data.f1 * 100).toFixed(1)}%` : 'N/A';
                const isActive = data.is_active !== false && data.status !== 'disabled';
                const statusBadge = isActive
                    ? '<span class="badge bg-success">启用</span>'
                    : '<span class="badge bg-secondary">停用</span>';
                const defaultBadge = data.is_default
                    ? '<span class="badge bg-info text-dark">默认</span>'
                    : '<span class="badge bg-light text-muted">-</span>';

                return `
                    <tr>
                        <td>${model.name}</td>
                        <td>${model.type}</td>
                        <td>${defaultBadge}</td>
                        <td>${statusBadge}</td>
                        <td>${accuracy}</td>
                        <td>${recall}</td>
                        <td>${f1}</td>
                        <td>${data.last_trained ? new Date(data.last_trained).toLocaleString() : 'N/A'}</td>
                        <td>${data.file_size_mb ? data.file_size_mb + ' MB' : '0 MB'}</td>
                        <td>
                            <button class="btn btn-sm btn-outline-secondary set-default" data-model="${model.key}">设为默认</button>
                            <button class="btn btn-sm btn-outline-${isActive ? 'warning' : 'success'} toggle-active" data-active="${isActive}" data-model="${model.key}">${isActive ? '禁用' : '启用'}</button>
                            <button class="btn btn-sm btn-outline-primary load-model" data-model="${model.key}">加载</button>
                            <button class="btn btn-sm btn-outline-secondary test-model" data-model="${model.key}">测试</button>
                            <button class="btn btn-sm btn-outline-success retrain-model" data-model="${model.key}">再训练</button>
                            <button class="btn btn-sm btn-outline-dark upload-model" data-model="${model.key}">上传</button>
                        </td>
                    </tr>
                `;
            }).join('');

            while (wrapper.firstChild) {
                fragment.appendChild(wrapper.firstChild);
            }
            tbody.innerHTML = '';
            tbody.appendChild(fragment);
        } catch (error) {
            console.error('渲染模型详情失败:', error);
        }
    }

    updatePerformanceChart() {
        try {
            if (!this.performanceData || !this.performanceChart) return;
            const labels = this.performanceData.labels || [];

            this.performanceChart.data = {
                labels,
                datasets: [
                    {
                        label: '准确率',
                        data: this.performanceData.accuracy || [],
                        backgroundColor: 'rgba(54, 162, 235, 0.6)',
                        borderWidth: 0
                    },
                    {
                        label: '召回率',
                        data: this.performanceData.recall || [],
                        backgroundColor: 'rgba(75, 192, 192, 0.6)',
                        borderWidth: 0
                    },
                    {
                        label: 'F1分数',
                        data: this.performanceData.f1 || [],
                        backgroundColor: 'rgba(255, 159, 64, 0.6)',
                        borderWidth: 0
                    }
                ]
            };
            this.performanceChart.update();

            if (this.responseChart) {
                this.responseChart.data = {
                    labels,
                    datasets: [
                        {
                            label: '推理时间(s)',
                            data: this.performanceData.response_time || [],
                            borderColor: 'rgba(99, 132, 255, 0.9)',
                            backgroundColor: 'rgba(99, 132, 255, 0.2)',
                            fill: true,
                            tension: 0.3
                        }
                    ]
                };
                this.responseChart.update();
            }
        } catch (error) {
            console.error('更新性能图表失败:', error);
        }
    }

    async loadModel(modelKey) {
        try {
            const res = await fetch(`/api/models/${modelKey}/load`, { method: 'POST' });
            const data = await res.json();
            if (!res.ok || !data.success) throw new Error(data.message || '模型加载失败');
            this.showFallbackAlert(data.message || '模型加载成功', 'success');
            await this.loadModelsStatus();
        } catch (error) {
            this.showFallbackAlert(error.message, 'danger');
        }
    }

    async testModel(modelKey) {
        try {
            const res = await fetch(`/api/models/${modelKey}/test`, { method: 'POST' });
            const data = await res.json();
            if (!res.ok || !data.success) throw new Error(data.message || '模型测试失败');
            const metrics = data.metrics || {};
            this.showFallbackAlert(
                `${modelKey.toUpperCase()} 测试完成，准确率 ${(metrics.accuracy * 100).toFixed(1)}%`,
                'success',
                3500
            );
            await this.loadModelsStatus();
        } catch (error) {
            this.showFallbackAlert(error.message, 'danger');
        }
    }

    async toggleActive(modelKey, active) {
        try {
            const res = await fetch(`/api/models/${modelKey}/active`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ active })
            });
            const data = await res.json();
            if (!res.ok || !data.success) throw new Error(data.message || '更新失败');
            this.showFallbackAlert(data.message || '状态已更新', 'success');
            await this.loadModelsStatus();
        } catch (error) {
            this.showFallbackAlert(error.message, 'danger');
        }
    }

    async setDefault(modelKey) {
        try {
            const res = await fetch(`/api/models/${modelKey}/default`, { method: 'POST' });
            const data = await res.json();
            if (!res.ok || !data.success) throw new Error(data.message || '设置失败');
            this.showFallbackAlert(data.message || '已设为默认', 'success');
            await this.loadModelsStatus();
        } catch (error) {
            this.showFallbackAlert(error.message, 'danger');
        }
    }

    openUpload(modelKey) {
        this.uploadTargetModel = modelKey;
        const input = document.getElementById('upload-model-file');
        if (input) {
            input.click();
        }
    }

    async uploadModelFile(modelKey, file) {
        const formData = new FormData();
        formData.append('model_key', modelKey);
        formData.append('file', file);
        try {
            const res = await fetch('/api/models/upload', { method: 'POST', body: formData });
            const data = await res.json();
            if (!res.ok || !data.success) throw new Error(data.message || '上传失败');
            this.showFallbackAlert(data.message || '上传成功', 'success');
            await this.loadModelsStatus();
        } catch (error) {
            this.showFallbackAlert(error.message, 'danger');
        }
    }

    async retrainModel(modelKey) {
        await this.startTraining({ model_type: modelKey, dataset: 'default', epochs: 50 });
    }

    async startTraining(payloadFromShortcut) {
        try {
            const form = document.getElementById('training-form');
            const modalEl = document.getElementById('trainingModal');
            const progressEl = document.getElementById('training-progress');

            const payload = payloadFromShortcut || (() => {
                const formData = new FormData(form);
                return {
                    model_type: formData.get('model_type'),
                    dataset: formData.get('dataset'),
                    epochs: parseInt(formData.get('epochs') || 50, 10),
                    batch_size: parseInt(formData.get('batch_size') || 32, 10),
                    cross_validation: formData.get('cross_validation') === 'on',
                    feature_selection: formData.get('feature_selection') === 'on',
                    hyperparameter_tuning: formData.get('hyperparameter_tuning') === 'on',
                    validation_split: parseFloat(formData.get('validation_split') || 0.2)
                };
            })();

            if (!payload.model_type) {
                this.showFallbackAlert('请先选择模型类型', 'warning');
                return;
            }

            if (modalEl && typeof bootstrap !== 'undefined' && bootstrap.Modal) {
                const modal = bootstrap.Modal.getOrCreateInstance(modalEl);
                modal.show();
            }

            if (progressEl) {
                progressEl.innerHTML = `
                    <div class="progress mb-2">
                        <div class="progress-bar progress-bar-striped progress-bar-animated" role="progressbar" style="width: 5%;" id="training-progress-bar"></div>
                    </div>
                    <div id="training-log" class="small text-muted">训练启动中...</div>
                `;
            }

            const progressBar = document.getElementById('training-progress-bar');
            const logEl = document.getElementById('training-log');
            let pct = 5;
            const timer = setInterval(() => {
                pct = Math.min(95, pct + Math.random() * 10);
                if (progressBar) progressBar.style.width = `${pct}%`;
            }, 500);
            if (logEl) logEl.textContent = `正在训练 ${payload.model_type.toUpperCase()} 模型...`;

            const res = await fetch('/api/models/train', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });
            const data = await res.json();
            clearInterval(timer);
            if (progressBar) progressBar.style.width = '100%';
            if (!res.ok || !data.success) throw new Error(data.message || '训练失败');

            if (progressEl) {
                progressEl.innerHTML = `<p>${data.message}</p>`;
            }
            this.showFallbackAlert(data.message || '训练完成', 'success', 4000);
            await this.loadModelsStatus();
            await this.loadPerformanceData();
            await this.loadTrainingHistory();
        } catch (error) {
            console.error('训练失败:', error);
            this.showFallbackAlert(error.message || '训练失败', 'danger');
        }
    }

    // 内存清理
    destroy() {
        if (this.performanceChart) {
            this.performanceChart.destroy();
        }
        clearTimeout(this.debounceTimer);
        this.models = {};
        this.isLoading = false;
    }
}

// 初始化 - 延迟加载
document.addEventListener('DOMContentLoaded', () => {
    if (document.querySelector('#models-status')) {
        // 延迟初始化，优先加载页面核心内容
        setTimeout(() => {
            window.modelManagement = new ModelManagement();
        }, 300);
    }

    // 页面卸载时清理资源
    window.addEventListener('beforeunload', () => {
        if (window.modelManagement) {
            window.modelManagement.destroy();
        }
    });
});