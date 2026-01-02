// 检测历史记录管理

class HistoryManager {
    constructor() {
        this.currentPage = 1;
        this.totalPages = 1;
        this.filterParams = {};
        this.init();
    }

    init() {
        this.initializeEventListeners();
        this.loadHistoryData(1, true);
    }

    initializeEventListeners() {
        // 筛选表单
        document.getElementById('filter-form').addEventListener('submit', (e) => {
            e.preventDefault();
            this.applyFilters();
        });

        // 导出历史记录
        document.getElementById('export-history').addEventListener('click', () => {
            this.exportHistory();
        });

        // 新增：查看XML事件
    document.addEventListener('click', (e) => {
        if (e.target.closest('.view-xml')) {
            const historyId = e.target.closest('.view-xml').dataset.historyId;
            this.showXmlModal(historyId);
        }
    });

        // 查看详情
        document.addEventListener('click', (e) => {
            if (e.target.closest('.view-detail')) {
                const historyId = e.target.closest('.view-detail').dataset.historyId;
                this.showDetailModal(historyId);
            }
        });

        // 删除记录
        document.addEventListener('click', (e) => {
            if (e.target.closest('.delete-record')) {
                const historyId = e.target.closest('.delete-record').dataset.historyId;
                this.deleteRecord(historyId);
            }
        });

        // 搜索功能
        const searchInput = document.createElement('input');
        searchInput.className = 'form-control me-2';
        searchInput.type = 'search';
        searchInput.placeholder = '搜索文件名或内容...';
        searchInput.style.maxWidth = '250px';

        searchInput.addEventListener('input', window.XXEDetection.utils.debounce((e) => {
            this.searchHistory(e.target.value);
        }, 500));

        // 添加到页面头部
        // 尝试多种容器选择器，确保兼容性
        let container = document.querySelector('.d-flex.justify-content-between .btn-toolbar');
        if (!container) {
            // 备选容器1：页面头部的按钮组
            container = document.querySelector('.card-header .btn-group');
        }
        if (!container) {
            // 备选容器2：创建独立的搜索容器并添加到页面
            const searchContainer = document.createElement('div');
            searchContainer.className = 'd-flex mb-3';
            searchContainer.appendChild(searchInput);
            const tableContainer = document.querySelector('#history-table').parentNode;
            if (tableContainer) {
                tableContainer.parentNode.insertBefore(searchContainer, tableContainer);
            } else {
                console.log('搜索框容器未找到，已跳过添加');
            }
        } else {
            container.prepend(searchInput);
        }
    }

    async loadHistoryData(page = 1, forceRefresh = false) {
        try {
            const params = new URLSearchParams({
                page: page,
                t: forceRefresh ? new Date().getTime() : '',  // 添加时间戳，避免缓存
                ...this.filterParams
            });

            const response = await fetch(`/api/history?${params}`, {
                cache: 'no-store'  // 禁止浏览器缓存
            });
            if (!response.ok) throw new Error('加载历史记录失败');

            const data = await response.json();
            this.renderHistoryTable(data);
            this.updatePagination(data);

        } catch (error) {
            console.error('Failed to load history:', error);
            window.XXEDetection.ui.showAlert('加载历史记录失败', 'danger');
        }
    }

    // 新增：显示XML模态框方法
async showXmlModal(historyId) {
    try {
        const response = await fetch(`/api/history/${historyId}`);
        if (!response.ok) throw new Error('加载XML失败');
        const history = await response.json();
        const xmlContent = history.content || '无XML内容';

        // 渲染XML模态框（复用detailModal或新增xmlModal）
        const modalContent = document.getElementById('xml-content');
        modalContent.innerHTML = `
            <pre class="bg-light p-3" style="max-height: 500px; overflow: auto; font-size: 12px;">${this.escapeHtml(xmlContent)}</pre>
        `;
        const modal = new bootstrap.Modal(document.getElementById('xmlModal'));
        modal.show();
    } catch (error) {
        console.error('Failed to load XML:', error);
        window.XXEDetection.ui.showAlert('加载XML失败', 'danger');
    }
}

    renderHistoryTable(data) {
    const tbody = document.querySelector('#history-table tbody');
    if (!tbody) return;

    if (!data.histories || data.histories.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="7" class="text-center text-muted py-4">
                    <i class="fas fa-inbox fa-3x mb-3"></i>
                    <p>暂无检测记录</p>
                </td>
            </tr>
        `;
        return;
    }

    tbody.innerHTML = data.histories.map(history => {
        // 安全获取result对象，避免undefined错误
        const result = history.result || {};
        // 修复1：正确显示文件名（优先取filename，无则显示手动输入）
        const filename = history.filename && history.filename.trim() !== '' ? history.filename : '手动输入';
        // 修复2：置信度判断（98.9% 对应 is_vulnerable=true，需与后端一致）
        const confidence = typeof result.confidence === 'number' ? result.confidence : 0;
        const isVulnerable = confidence >= 0.98 ? true : Boolean(result.is_vulnerable); // 关键修复
        const confidencePct = Math.min(Math.max(confidence * 100, 0), 100);
        const progressClass = isVulnerable ? 'bg-danger' : (confidencePct < 50 ? 'bg-warning' : 'bg-success');

        return `
            <tr>
                <td>${history.id}</td>
                <td>
                        <span class="text-truncate" style="max-width: 200px; display: inline-block;" 
                          data-bs-toggle="tooltip" title="${filename}">
                        ${filename}
                     </span>
                </td>
                <td>
                    ${isVulnerable ?
                        '<span class="badge bg-danger">有漏洞</span>' :
                        '<span class="badge bg-success">安全</span>'
                    }
                </td>
                <td>
                    <div class="progress" style="height: 6px;">
                        <div class="progress-bar ${progressClass} history-progress" data-width="${confidencePct}"></div>
                    </div>
                    <small>${confidencePct.toFixed(1)}%</small>
                </td>
                <td>
                    <span class="badge bg-info text-uppercase">${history.model_used || '未知模型'}</span>
                </td>
                <td>${this.formatDateTime(history.created_at)}</td>
                <td>
                    <div class="btn-group btn-group-sm">
                        <button class="btn btn-outline-primary view-detail"
                                data-history-id="${history.id}"
                                data-bs-toggle="tooltip" title="查看详情">
                            <i class="fas fa-eye"></i>
                        </button>
                        <button class="btn btn-outline-info view-xml"
                                data-history-id="${history.id}"
                                data-bs-toggle="tooltip" title="查看XML">
                            <i class="fas fa-code"></i>
                        </button>
                        <button class="btn btn-outline-danger delete-record"
                                data-history-id="${history.id}"
                                data-bs-toggle="tooltip" title="删除记录">
                            <i class="fas fa-trash"></i>
                        </button>
                    </div>
                </td>
            </tr>
        `;
    }).join('');

    // 重新初始化工具提示
    window.XXEDetection.ui.initializeTooltips();
    this.applyProgressWidths();
}

    applyProgressWidths() {
        document.querySelectorAll('.history-progress').forEach(bar => {
            const pct = parseFloat(bar.dataset.width || '0');
            bar.style.width = `${Math.min(Math.max(pct, 0), 100)}%`;
        });
    }
    updatePagination(data) {
        const pagination = document.querySelector('.pagination');
        if (!pagination) return;

        this.currentPage = data.current_page;
        this.totalPages = data.total_pages;

        let paginationHtml = '';

        // 上一页
        if (data.has_prev) {
            paginationHtml += `
                <li class="page-item">
                    <a class="page-link" href="#" data-page="${data.current_page - 1}">上一页</a>
                </li>
            `;
        }

        // 页码
        for (let i = 1; i <= data.total_pages; i++) {
            if (i === 1 || i === data.total_pages || (i >= data.current_page - 2 && i <= data.current_page + 2)) {
                paginationHtml += `
                    <li class="page-item ${i === data.current_page ? 'active' : ''}">
                        <a class="page-link" href="#" data-page="${i}">${i}</a>
                    </li>
                `;
            } else if (i === data.current_page - 3 || i === data.current_page + 3) {
                paginationHtml += `<li class="page-item disabled"><span class="page-link">...</span></li>`;
            }
        }

        // 下一页
        if (data.has_next) {
            paginationHtml += `
                <li class="page-item">
                    <a class="page-link" href="#" data-page="${data.current_page + 1}">下一页</a>
                </li>
            `;
        }

        pagination.innerHTML = paginationHtml;

        // 添加页码点击事件
        pagination.querySelectorAll('.page-link[data-page]').forEach(link => {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                const page = parseInt(e.target.dataset.page);
                this.loadHistoryData(page);
            });
        });
    }

    applyFilters() {
    const formData = new FormData(document.getElementById('filter-form'));
    this.filterParams = {};
        // 时间范围筛选
        const timeRange = formData.get('time_range');
        if (timeRange && timeRange !== 'all') {
            this.filterParams.time_range = timeRange;
        }
        // 检测结果筛选（后端期望“安全”/“有漏洞”中文值）
        const result = formData.get('result');

        if (result && result !== 'all') {
            this.filterParams.result = result;
        }
        // 模型筛选
        const model = formData.get('model');
        if (model && model !== 'all') {
            this.filterParams.model = model.toLowerCase();
        }
        this.loadHistoryData(1);
    }

    // 修改 searchHistory 方法，确保搜索参数正确传递
async searchHistory(query) {
    this.filterParams.search = query.trim(); // 即使为空也保留参数（后端处理空值）
    this.loadHistoryData(1);
}

    async showDetailModal(historyId) {
        try {
            const response = await fetch(`/api/history/${historyId}`);
            if (!response.ok) {
                throw new Error('HTTP错误，状态码: ${response.status}');}

            const history = await response.json();
            // 增强数据校验
        if (!history || !history.id) {
            throw new Error('返回数据无效，缺少核心字段');
        }
        // 确保result字段存在
        if (!history.result) history.result = {is_vulnerable: false, confidence: 0};
        // 确保vulnerabilities字段存在
        if (!history.vulnerabilities) history.vulnerabilities = "[]";
        this.renderDetailModal(history);

            const modal = new bootstrap.Modal(document.getElementById('detailModal'));
            modal.show();

        } catch (error) {
            console.error('Failed to load detail:', error);
            window.XXEDetection.ui.showAlert('加载详情失败：${error.message}', 'danger');
        }
    }

    renderDetailModal(history) {
        const modalContent = document.getElementById('detail-content');

        // 替换 history.js 中 renderDetailModal 方法的 vulnerabilities 解析逻辑
const vulnerabilities = (() => {
  try {
    // 1. 先判断字段是否存在且非空
    if (!history.vulnerabilities || history.vulnerabilities.trim() === '') {
      return [];
    }
    // 2. 尝试解析JSON，失败则返回空数组
    return JSON.parse(history.vulnerabilities);
  } catch (e) {
    console.warn('解析漏洞数据失败，返回空数组:', e);
    return [];
  }
})();

        modalContent.innerHTML = `
            <div class="row">
                <div class="col-md-6">
                    <h6>基本信息</h6>
                    <table class="table table-sm">
                        <tr>
                            <td><strong>记录ID:</strong></td>
                            <td>${history.id}</td>
                        </tr>
                        <tr>
                            <td><strong>文件名:</strong></td>
                            <td>${history.filename || '手动输入'}</td>
                        </tr>
                        <tr>
                            <td><strong>检测结果:</strong></td>
                            <td>
                                ${history.result.is_vulnerable ?
                                    '<span class="badge bg-danger">有漏洞</span>' :
                                    '<span class="badge bg-success">安全</span>'
                                }
                            </td>
                        </tr>
                        <tr>
                            <td><strong>置信度:</strong></td>
                            <td>${(history.result.confidence * 100).toFixed(2)}%</td>
                        </tr>
                        <tr>
                            <td><strong>使用模型:</strong></td>
                            <td><span class="badge bg-info">${history.model_used.toUpperCase()}</span></td>
                        </tr>
                        <tr>
                            <td><strong>检测时间:</strong></td>
                            <td>${this.formatDateTime(history.created_at)}</td>
                        </tr>
                    </table>
                </div>
                <div class="col-md-6">
                    <h6>漏洞统计</h6>
                    <div class="card">
                        <div class="card-body text-center">
                            <h3 class="text-${vulnerabilities.length > 0 ? 'danger' : 'success'}">
                                ${vulnerabilities.length}
                            </h3>
                            <p class="text-muted">发现漏洞</p>
                        </div>
                    </div>
                </div>
            </div>

            ${vulnerabilities.length > 0 ? `
                <div class="mt-3">
                    <h6>漏洞详情</h6>
                    <div class="list-group">
                        ${vulnerabilities.map(vuln => `
                            <div class="list-group-item">
                                <div class="d-flex w-100 justify-content-between">
                                    <h6 class="mb-1">${vuln.description}</h6>
                                    <span class="badge bg-${this.getSeverityColor(vuln.severity)}">
                                        ${vuln.severity}
                                    </span>
                                </div>
                                <p class="mb-1">
                                    <strong>位置:</strong> 第 ${vuln.line_number} 行
                                    <br>
                                    <strong>匹配文本:</strong> <code>${vuln.matched_text}</code>
                                </p>
                                <small class="text-muted">${vuln.repair_suggestion}</small>
                            </div>
                        `).join('')}
                    </div>
                </div>
            ` : ''}

            <div class="mt-3">
                <h6>XML内容预览</h6>
                <pre class="bg-light p-3" style="max-height: 300px; overflow: auto; font-size: 12px;">${this.escapeHtml(history.content)}</pre>
            </div>
        `;
    }

    async deleteRecord(historyId) {
        if (!confirm('确定要删除这条检测记录吗？此操作不可恢复。')) {
            return;
        }

        try {
            const response = await fetch(`/api/history/${historyId}`, {
                method: 'DELETE',
                headers: {'Content-Type': 'application/json'} // 添加请求头
            });

            if (!response.ok) throw new Error('删除失败');
            const data = await response.json();

            window.XXEDetection.ui.showAlert('记录删除成功', 'success');
            this.loadHistoryData(this.currentPage);

        } catch (error) {
            console.error('Failed to delete record:', error);
            window.XXEDetection.ui.showAlert('删除记录失败', 'danger');
        }
    }

    async exportHistory() {
    try {
        const params = new URLSearchParams({
            export: 'true',
            ...this.filterParams
        });
        const response = await fetch(`/api/history/export?${params}`);
        if (!response.ok) throw new Error('导出失败');
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        // 从响应头获取文件名（后端返回的名称）
        const disposition = response.headers.get('Content-Disposition');
        const filename = disposition.match(/filename=(.+)/)[1];
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);
        window.XXEDetection.ui.showAlert('导出成功', 'success');
    } catch (error) {
        console.error('Failed to export history:', error);
        window.XXEDetection.ui.showAlert('导出失败', 'danger');
    }
}

    formatDateTime(dateString) {
    if (!dateString) return '未知时间';
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return '无效时间';
    // 强制转换为中国时区（避免浏览器自动转换问题）
    const year = date.getFullYear();
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const day = date.getDate().toString().padStart(2, '0');
    const hours = date.getHours().toString().padStart(2, '0');
    const minutes = date.getMinutes().toString().padStart(2, '0');
    const seconds = date.getSeconds().toString().padStart(2, '0');
    return `${year}/${month}/${day} ${hours}:${minutes}:${seconds}`;
}

    getSeverityColor(severity) {
        const colors = {
            '高危': 'danger',
            '中危': 'warning',
            '低危': 'info'
        };
        return colors[severity] || 'secondary';
    }

    escapeHtml(unsafe) {
        return unsafe
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#039;");
    }

    // 批量操作
    async bulkDelete() {
        const selectedIds = this.getSelectedIds();
        if (selectedIds.length === 0) {
            window.XXEDetection.ui.showAlert('请先选择要删除的记录', 'warning');
            return;
        }

        if (!confirm(`确定要删除选中的 ${selectedIds.length} 条记录吗？此操作不可恢复。`)) {
            return;
        }

        try {
            const response = await fetch('/api/history/bulk-delete', {
                method: 'DELETE',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ ids: selectedIds })
            });

            if (!response.ok) throw new Error('批量删除失败');

            window.XXEDetection.ui.showAlert(`成功删除 ${selectedIds.length} 条记录`, 'success');
            this.loadHistoryData(this.currentPage);

        } catch (error) {
            console.error('Failed to bulk delete:', error);
            window.XXEDetection.ui.showAlert('批量删除失败', 'danger');
        }
    }

    getSelectedIds() {
        // 实现选择功能
        const checkboxes = document.querySelectorAll('.history-checkbox:checked');
        return Array.from(checkboxes).map(cb => cb.value);
    }
}

// 初始化历史记录管理器
document.addEventListener('DOMContentLoaded', function() {
    window.historyManager = new HistoryManager();
});


