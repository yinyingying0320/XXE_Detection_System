// 系统日志 - 性能优化版
class SystemLogs {
    constructor() {
        this.logs = [];
        this.filterParams = {};
        this.currentPage = 1;
        this.totalPages = 1;
        this.liveLogsEnabled = false;
        this.liveLogsCount = 0;
        this.liveLogInterval = null;
        this.isFetching = false;
        this.logCache = new Map(); // 缓存日志详情减少请求
        this.init();
    }

    init() {
        // 分阶段初始化
        this.initializeCriticalComponents();

        // 非关键组件延迟初始化
        setTimeout(() => {
            try {
                this.loadLogStats();
                this.loadUserOptions();
                this.startLiveLogs();
            } catch (error) {
                console.error('日志统计初始化失败:', error);
            }
        }, 1000);
    }

    // 初始化关键组件（立即执行）
    initializeCriticalComponents() {
        try {
            this.initializeEventListeners();
            this.loadLogs(); // 优先加载日志列表
        } catch (error) {
            console.error('系统日志关键组件初始化失败:', error);
            this.showFallbackAlert('系统日志初始化失败', 'danger');
        }
    }

    // 事件监听优化 - 减少监听器数量
    initializeEventListeners() {
        // 统一事件委托
        document.addEventListener('click', (e) => {
            const target = e.target.closest('[id], [class]');
            if (!target) return;

            if (target.id === 'refresh-logs') {
                this.currentPage = 1;
                this.loadLogs();
            } else if (target.id === 'export-logs') {
                this.exportLogs();
            } else if (target.id === 'clear-logs') {
                this.clearLogs();
            } else if (target.id === 'reset-filters') {
                this.resetFilters();
            } else if (target.classList.contains('view-log-detail')) {
                const logId = target.dataset.logId;
                if (logId) this.viewLogDetail(logId);
            }
        });

        // 过滤表单提交
        const filterForm = document.getElementById('log-filter-form');
        if (filterForm) {
            filterForm.addEventListener('submit', (e) => {
                e.preventDefault();
                this.currentPage = 1;
                this.applyFilters();
                // 防抖加载日志
                clearTimeout(this.debounceTimer);
                this.debounceTimer = setTimeout(() => this.loadLogs(), 300);
            });
        }

        // 实时日志开关
        const liveToggle = document.getElementById('live-logs-toggle');
        if (liveToggle) {
            liveToggle.addEventListener('change', (e) => {
                this.liveLogsEnabled = e.target.checked;
                this.liveLogsEnabled ? this.startLiveLogs() : this.stopLiveLogs();
            });
        }
    }

    // 加载日志 - 节流处理
    async loadLogs() {
        if (this.isFetching) return;
        this.isFetching = true;

        try {
            const params = new URLSearchParams({
                page: this.currentPage,
                limit: 20, // 限制每页数量减少内存占用
                ...this.filterParams
            });

            // 添加超时控制
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 15000);

            const response = await fetch(`/api/logs?${params.toString()}`, {
                signal: controller.signal,
                headers: {
                    'Accept': 'application/json',
                    'Cache-Control': 'no-cache'
                }
            });

            clearTimeout(timeoutId);
            if (!response.ok) throw new Error(`加载日志失败: ${response.statusText}`);

            const data = await response.json();
            this.logs = data.logs || [];
            this.totalPages = Math.min(data.total_pages || 1, 50); // 限制最大页数

            // 使用requestAnimationFrame优化渲染
            requestAnimationFrame(() => {
                this.renderLogsTable();
                this.updatePagination();
            });

        } catch (error) {
            if (error.name !== 'AbortError') {
                console.error('加载日志失败:', error);
                this.showFallbackAlert(`加载日志失败: ${error.message}`, 'danger');
            }
        } finally {
            this.isFetching = false;
        }
    }

    // 渲染日志表格 - 减少DOM操作
    renderLogsTable() {
        try {
            const tbody = document.getElementById('logs-list');
            if (!tbody) return;

            if (this.logs.length === 0) {
                tbody.innerHTML = `
                    <tr>
                        <td colspan="8" class="text-center text-muted py-4">
                            <i class="fas fa-clipboard-list fa-3x mb-3"></i>
                            <p>暂无日志记录</p>
                        </td>
                    </tr>
                `;
                return;
            }

            // 批量渲染减少重绘
            const fragment = document.createDocumentFragment();
            const rows = document.createElement('tbody');

            rows.innerHTML = this.logs.map(log => `
                <tr>
                    <td><span title="${this.formatDateTime(log.created_at)}">${this.formatRelativeTime(log.created_at)}</span></td>
                    <td><span class="badge ${this.getLevelBadgeClass(log.level)}">${this.getLevelDisplayName(log.level)}</span></td>
                    <td>${log.user ? `<div class="d-flex align-items-center"><div class="avatar-xs bg-primary rounded-circle me-2" style="width:20px;height:20px;"><span style="font-size:10px;">${log.user.username.charAt(0).toUpperCase()}</span></div>${log.user.username}</div>` : '<span class="text-muted">系统</span>'}</td>
                    <td><span title="${log.action || ''}">${this.truncateText(log.action, 30)}</span></td>
                    <td><code>${log.ip_address || 'N/A'}</code></td>
                    <td><span title="${log.user_agent || ''}">${this.truncateText(this.getBrowserInfo(log.user_agent), 25)}</span></td>
                    <td><span title="${log.details || ''}">${this.truncateText(log.details, 40)}</span></td>
                    <td><button class="btn btn-sm btn-outline-primary view-log-detail" data-log-id="${log.id}" title="查看详情"><i class="fas fa-search"></i></button></td>
                </tr>
            `).join('');

            // 一次性替换内容
            while (rows.firstChild) {
                fragment.appendChild(rows.firstChild);
            }
            tbody.innerHTML = '';
            tbody.appendChild(fragment);

        } catch (error) {
            console.error('渲染日志表格失败:', error);
        }
    }
    // 在SystemLogs类中添加以下缺失的方法

// 格式化日期时间
formatDateTime(timestamp) {
    if (!timestamp) return '';
    const date = new Date(timestamp);
    return date.toLocaleString('zh-CN', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
    });
}

// 格式化相对时间（如"3分钟前"）
formatRelativeTime(timestamp) {
    if (!timestamp) return '';
    const now = new Date();
    const past = new Date(timestamp);
    const diffMs = now - past;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHours / 24);

    if (diffMins < 1) return '刚刚';
    if (diffMins < 60) return `${diffMins}分钟前`;
    if (diffHours < 24) return `${diffHours}小时前`;
    if (diffDays < 30) return `${diffDays}天前`;

    return this.formatDateTime(timestamp);
}

// 获取日志级别对应的徽章样式
getLevelBadgeClass(level) {
    const levelMap = {
        'error': 'bg-danger',
        'warn': 'bg-warning',
        'info': 'bg-info',
        'success': 'bg-success',
        'debug': 'bg-secondary'
    };
    return levelMap[level] || 'bg-primary';
}

// 获取日志级别显示名称
getLevelDisplayName(level) {
    const levelNames = {
        'error': '错误',
        'warn': '警告',
        'info': '信息',
        'success': '成功',
        'debug': '调试'
    };
    return levelNames[level] || level;
}

// 截断文本
truncateText(text, length) {
    if (!text) return '';
    return text.length > length ? text.substring(0, length) + '...' : text;
}

// 获取浏览器信息
getBrowserInfo(userAgent) {
    if (!userAgent) return '未知浏览器';

    // 简单的浏览器检测逻辑，可根据需要扩展
    if (userAgent.includes('Chrome')) return 'Chrome';
    if (userAgent.includes('Firefox')) return 'Firefox';
    if (userAgent.includes('Safari')) return 'Safari';
    if (userAgent.includes('Edge')) return 'Edge';
    if (userAgent.includes('MSIE') || userAgent.includes('Trident/')) return 'IE';

    return '未知浏览器';
}

// 更新分页控件
updatePagination() {
    const paginationContainer = document.getElementById('logs-pagination');
    if (!paginationContainer) return;

    // 简单分页实现，可根据需要完善
    paginationContainer.innerHTML = `
        <nav>
            <ul class="pagination justify-content-center">
                <li class="page-item ${this.currentPage <= 1 ? 'disabled' : ''}">
                    <a class="page-link" href="#" data-page="${this.currentPage - 1}">上一页</a>
                </li>
                <li class="page-item active">
                    <span class="page-link">${this.currentPage}/${this.totalPages}</span>
                </li>
                <li class="page-item ${this.currentPage >= this.totalPages ? 'disabled' : ''}">
                    <a class="page-link" href="#" data-page="${this.currentPage + 1}">下一页</a>
                </li>
            </ul>
        </nav>
    `;

    // 添加分页点击事件
    paginationContainer.querySelectorAll('.page-link').forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            const page = parseInt(link.dataset.page);
            if (page && page !== this.currentPage && page >= 1 && page <= this.totalPages) {
                this.currentPage = page;
                this.loadLogs();
            }
        });
    });
}

// 应用过滤器
applyFilters() {
    const filterForm = document.getElementById('log-filter-form');
    if (!filterForm) return;

    // 收集表单过滤参数
    this.filterParams = Array.from(filterForm.elements).reduce((params, element) => {
        if (element.name && element.value) {
            params[element.name] = element.value;
        }
        return params;
    }, {});
}

// 查看日志详情
viewLogDetail(logId) {
    if (!logId) return;

    // 先检查缓存
    if (this.logCache.has(logId)) {
        this.showLogDetailModal(this.logCache.get(logId));
        return;
    }

    // 缓存未命中则请求接口
    fetch(`/api/logs/${logId}`)
        .then(response => {
            if (!response.ok) throw new Error('获取日志详情失败');
            return response.json();
        })
        .then(log => {
            // 存入缓存
            this.logCache.set(logId, log);
            this.showLogDetailModal(log);
        })
        .catch(error => {
            console.error('查看日志详情失败:', error);
            this.showFallbackAlert('无法加载日志详情，请稍后重试', 'danger');
        });
}

// 显示日志详情模态框
showLogDetailModal(log) {
    // 确保模态框容器存在（需配合对应的HTML）
    let modal = document.getElementById('log-detail-modal');
    if (!modal) {
        // 动态创建模态框
        modal = document.createElement('div');
        modal.id = 'log-detail-modal';
        modal.className = 'modal fade';
        modal.innerHTML = `
            <div class="modal-dialog modal-lg">
                <div class="modal-content">
                    <div class="modal-header">
                        <h5 class="modal-title">日志详情</h5>
                        <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
                    </div>
                    <div class="modal-body pre-scrollable"></div>
                    <div class="modal-footer">
                        <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">关闭</button>
                    </div>
                </div>
            </div>
        `;
        document.body.appendChild(modal);
    }

    // 填充日志详情
    const body = modal.querySelector('.modal-body');
    body.innerHTML = `
        <table class="table table-striped">
            <tr><th>ID</th><td>${log.id}</td></tr>
            <tr><th>时间</th><td>${this.formatDateTime(log.created_at)}</td></tr>
            <tr><th>级别</th><td><span class="badge ${this.getLevelBadgeClass(log.level)}">${this.getLevelDisplayName(log.level)}</span></td></tr>
            <tr><th>用户</th><td>${log.user ? log.user.username : '系统'}</td></tr>
            <tr><th>操作</th><td>${log.action || '-'}</td></tr>
            <tr><th>IP地址</th><td>${log.ip_address || '-'}</td></tr>
            <tr><th>浏览器</th><td>${this.getBrowserInfo(log.user_agent)}</td></tr>
            <tr><th>详情</th><td><pre class="bg-light p-3 rounded">${JSON.stringify(log.details, null, 2)}</pre></td></tr>
        </table>
    `;

    // 显示模态框（需要Bootstrap支持）
    const bootstrapModal = new bootstrap.Modal(modal);
    bootstrapModal.show();
}
// 导出日志
exportLogs() {
    try {
        const params = new URLSearchParams(this.filterParams);
        const exportUrl = `/api/logs/export?${params.toString()}`;

        // 创建隐藏的下载链接
        const link = document.createElement('a');
        link.href = exportUrl;
        link.download = `system-logs-${new Date().toISOString().slice(0, 10)}.csv`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    } catch (error) {
        console.error('导出日志失败:', error);
        this.showFallbackAlert('导出日志失败，请稍后重试', 'danger');
    }
}

// 清空日志
clearLogs() {
    if (confirm('确定要清空所有系统日志吗？此操作不可恢复。')) {
        fetch('/api/logs', {
            method: 'DELETE',
            headers: {
                'X-CSRF-Token': document.querySelector('meta[name="csrf-token"]')?.content
            }
        })
        .then(response => {
            if (response.ok) {
                this.logs = [];
                this.renderLogsTable();
                this.showFallbackAlert('日志已成功清空', 'success');
            } else {
                throw new Error('清空日志失败');
            }
        })
        .catch(error => {
            console.error('清空日志失败:', error);
            this.showFallbackAlert('清空日志失败，请稍后重试', 'danger');
        });
    }
}

// 加载日志统计
loadLogStats() {
    fetch('/api/logs/stats')
        .then(response => response.json())
        .then(data => {
            // 日志统计数据处理逻辑
            const statsContainer = document.getElementById('log-stats');
            if (statsContainer && data) {
                statsContainer.innerHTML = `
                    <div class="card-body">
                        <h5 class="card-title">日志统计</h5>
                        <div class="row">
                            <div class="col-md-3"><div class="stat-item">总日志数: ${data.total || 0}</div></div>
                            <div class="col-md-3"><div class="stat-item">错误日志: ${data.errors || 0}</div></div>
                            <div class="col-md-3"><div class="stat-item">警告日志: ${data.warnings || 0}</div></div>
                            <div class="col-md-3"><div class="stat-item">今日新增: ${data.today || 0}</div></div>
                        </div>
                    </div>
                `;
            }
        })
        .catch(error => {
            console.error('加载日志统计失败:', error);
        });
}

// 加载用户选项
loadUserOptions() {
    // 可以从服务器加载用户相关的日志设置选项
    this.userOptions = {
        autoRefresh: true,
        defaultView: 'table'
    };
}

// 更新实时日志指示器
updateLiveLogsIndicator() {
    const indicator = document.getElementById('live-logs-indicator');
    if (!indicator) return;

    if (this.liveLogsCount > 0) {
        indicator.textContent = `新日志: ${this.liveLogsCount}`;
        indicator.classList.remove('d-none');
    } else {
        indicator.classList.add('d-none');
    }
}

    // 实时日志优化 - 降低轮询频率
    startLiveLogs() {
        this.stopLiveLogs(); // 先停止现有轮询

        if (!this.liveLogsEnabled) return;

        // 降低轮询频率（从5秒改为10秒）减少请求
        this.liveLogInterval = setInterval(async () => {
            try {
                // 非活跃标签页暂停轮询
                if (document.hidden) return;

                const lastLogId = this.logs.length > 0 ? this.logs[0].id : 0;
                const response = await fetch(`/api/logs/new?last_id=${lastLogId}`, {
                    method: 'GET',
                    cache: 'no-cache',
                    timeout: 5000
                });

                if (!response.ok) return;

                const data = await response.json();
                if (data.new_logs && data.new_logs.length > 0) {
                    // 限制最大日志数量防止内存溢出
                    this.logs = [...data.new_logs, ...this.logs].slice(0, 100);
                    this.liveLogsCount += data.new_logs.length;

                    // 批量更新DOM
                    requestAnimationFrame(() => {
                        this.renderLogsTable();
                        this.updateLiveLogsIndicator();
                    });
                }
            } catch (error) {
                console.error('实时日志更新失败:', error);
            }
        }, 10000); // 10秒轮询一次
    }

    // 停止实时日志 - 清理定时器
    stopLiveLogs() {
        if (this.liveLogInterval) {
            clearInterval(this.liveLogInterval);
            this.liveLogInterval = null;
        }
        this.liveLogsCount = 0;
        this.updateLiveLogsIndicator();
    }

    // 重置过滤器 - 优化性能
    resetFilters() {
        const filterForm = document.getElementById('log-filter-form');
        if (filterForm) filterForm.reset();

        this.filterParams = {};
        this.currentPage = 1;

        // 延迟加载减少卡顿
        setTimeout(() => this.loadLogs(), 100);
    }

    // 通用提示框（同model_management）
    showFallbackAlert(message, type = 'info', duration = 3000) {
        if (window.XXEDetection?.ui?.showAlert) {
            window.XXEDetection.ui.showAlert(message, type, duration);
            return;
        }

        const alertId = `log-alert-${Date.now()}`;
        const alert = document.createElement('div');
        alert.id = alertId;
        alert.className = `alert alert-${type} fixed-top m-3`;
        alert.style.zIndex = '9999';
        alert.style.maxWidth = '500px';
        alert.innerHTML = `
            ${message}
            <button type="button" class="btn-close float-end" onclick="document.getElementById('${alertId}').remove()"></button>
        `;

        // 移除旧提示
        document.querySelectorAll('.alert.fixed-top').forEach(el => el.remove());
        document.body.appendChild(alert);

        setTimeout(() => {
            const el = document.getElementById(alertId);
            if (el) el.remove();
        }, duration);
    }

    // 内存清理
    destroy() {
        this.stopLiveLogs();
        clearTimeout(this.debounceTimer);
        this.logCache.clear();
        this.logs = [];
        this.isFetching = false;
    }

    // 其他方法保持不变...
}

// 初始化 - 性能优化
document.addEventListener('DOMContentLoaded', () => {
    if (document.querySelector('#logs-list')) {
        // 非阻塞初始化
        setTimeout(() => {
            window.systemLogs = new SystemLogs();
        }, 500);
    }

    // 页面卸载清理
    window.addEventListener('beforeunload', () => {
        if (window.systemLogs) {
            window.systemLogs.destroy();
        }
    });
});