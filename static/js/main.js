// 主JavaScript文件 - 全局功能和工具函数

// DOM加载完成后执行
document.addEventListener('DOMContentLoaded', function() {
    initializeApp();
});

function initializeApp() {
    // 初始化工具提示
    initializeTooltips();

    // 初始化弹出框
    initializePopovers();

    // 初始化侧边栏
    initializeSidebar();

    // 设置CSRF令牌
    setupCSRFToken();

    // 初始化主题切换
    initializeThemeToggle();

    // 加载系统状态
    loadSystemStatus();
}

// 侧边栏折叠与移动端展开
function initializeSidebar() {
    const body = document.body;
    // 取消折叠功能：确保始终展开并移除状态类
    body.classList.remove('sidebar-collapsed', 'sidebar-open');

    // 隐藏折叠相关按钮
    ['sidebar-toggle', 'mobile-sidebar-toggle', 'sidebar-fab-toggle'].forEach(id => {
        const el = document.getElementById(id);
        if (el) {
            el.style.display = 'none';
        }
    });

    // 依旧初始化工具提示（针对侧栏悬浮提示）
    updateSidebarTooltips(false);
}

function applySidebarState(collapsed, toggle, body) {
    body.classList.toggle('sidebar-collapsed', collapsed && window.innerWidth > 992);
    localStorage.setItem('sidebar-collapsed', collapsed ? 'true' : 'false');

    const updateIcon = (btn, isCollapsed) => {
        if (!btn) return;
        const icon = btn.querySelector('i');
        if (!icon) return;
        icon.classList.toggle('fa-angle-double-right', isCollapsed);
        icon.classList.toggle('fa-angle-double-left', !isCollapsed);
        icon.classList.toggle('fa-angles-right', isCollapsed);
        icon.classList.toggle('fa-angles-left', !isCollapsed);
    };

    updateIcon(toggle, collapsed);
    updateIcon(document.getElementById('sidebar-fab-toggle'), collapsed);
}

function updateSidebarTooltips(enabled) {
    const sidebarLinks = document.querySelectorAll('#sidebar .nav-link[data-bs-toggle="tooltip"]');
    sidebarLinks.forEach(link => {
        const tipInstance = bootstrap.Tooltip.getInstance(link);
        if (enabled) {
            if (!tipInstance) {
                new bootstrap.Tooltip(link);
            }
        } else if (tipInstance) {
            tipInstance.dispose();
        }
    });
}

// 初始化Bootstrap工具提示
function initializeTooltips() {
    const tooltipTriggerList = [].slice.call(document.querySelectorAll('[data-bs-toggle="tooltip"]'));
    tooltipTriggerList.map(function (tooltipTriggerEl) {
        return new bootstrap.Tooltip(tooltipTriggerEl);
    });
}

// 初始化Bootstrap弹出框
function initializePopovers() {
    const popoverTriggerList = [].slice.call(document.querySelectorAll('[data-bs-toggle="popover"]'));
    popoverTriggerList.map(function (popoverTriggerEl) {
        return new bootstrap.Popover(popoverTriggerEl);
    });
}

// 设置CSRF令牌
function setupCSRFToken() {
    const csrfToken = document.querySelector('meta[name="csrf-token"]');
    if (csrfToken) {
        // 为所有AJAX请求添加CSRF令牌
        $.ajaxSetup({
            headers: {
                'X-CSRF-TOKEN': csrfToken.getAttribute('content')
            }
        });
    }
}

// 初始化主题切换
function initializeThemeToggle() {
    const themeToggle = document.getElementById('theme-toggle');
    if (themeToggle) {
        themeToggle.addEventListener('click', function() {
            const currentTheme = document.documentElement.getAttribute('data-bs-theme');
            const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
            document.documentElement.setAttribute('data-bs-theme', newTheme);
            localStorage.setItem('theme', newTheme);

            // 更新图标
            const icon = this.querySelector('i');
            if (newTheme === 'dark') {
                icon.className = 'fas fa-sun';
            } else {
                icon.className = 'fas fa-moon';
            }
        });

        // 加载保存的主题
        const savedTheme = localStorage.getItem('theme') || 'light';
        document.documentElement.setAttribute('data-bs-theme', savedTheme);
    }
}

// 加载系统状态
function loadSystemStatus() {
    fetch('/api/system-status')
        .then(response => response.json())
        .then(data => {
            if (data.success && data.data) {
                updateSystemStatusUI(data.data);
            }
        })
        .catch(error => {
            console.error('Failed to load system status:', error);
        });
}

// 更新系统状态UI
function updateSystemStatusUI(status) {
    // 更新今日检测次数
    const todayDetections = document.getElementById('today-detections');
    const statistics = status.statistics || {};
    const todayCount = statistics.today_detections || statistics.total_detections || status.today_detections || 0;
    if (todayDetections) {
        todayDetections.textContent = todayCount;
    }

    const todayProgress = document.getElementById('today-detections-progress');
    if (todayProgress) {
        const percent = Math.min(todayCount * 2, 100);
        todayProgress.style.width = `${percent}%`;
    }

    // 更新CPU和内存使用率
    updateResourceUsage(status.resources);
}

// 更新资源使用情况
function updateResourceUsage(resourceData) {
    if (resourceData) {
        renderResourceUsage(resourceData);
        return;
    }

    fetch('/api/system-status')
        .then(response => response.json())
        .then(data => {
            const resources = data.data?.resources;
            if (data.success && resources) {
                renderResourceUsage(resources);
            }
        })
        .catch(error => console.log('Resource usage: 获取失败', error));
}

function renderResourceUsage(resources) {
    if (!resources) return;

    const cpuValue = Number(resources.cpu_usage ?? resources.cpu ?? resources.cpuUsage ?? 0);
    const memoryValue = Number(resources.memory_usage ?? resources.memory ?? resources.memoryUsage ?? 0);

    const cpuText = document.getElementById('cpu-usage');
    const cpuBar = document.getElementById('cpu-usage-bar');
    const memoryText = document.getElementById('memory-usage');
    const memoryBar = document.getElementById('memory-usage-bar');

    if (cpuText) cpuText.textContent = `${cpuValue.toFixed(0)}%`;
    if (cpuBar) cpuBar.style.width = `${Math.min(Math.max(cpuValue, 0), 100)}%`;
    if (memoryText) memoryText.textContent = `${memoryValue.toFixed(0)}%`;
    if (memoryBar) memoryBar.style.width = `${Math.min(Math.max(memoryValue, 0), 100)}%`;
}

// 通用AJAX错误处理
function handleAjaxError(xhr, textStatus, errorThrown) {
    console.error('AJAX Error:', textStatus, errorThrown);

    let errorMessage = '请求失败，请稍后重试';
    if (xhr.responseJSON && xhr.responseJSON.error) {
        errorMessage = xhr.responseJSON.error;
    } else if (xhr.status === 0) {
        errorMessage = '网络连接错误，请检查网络连接';
    } else if (xhr.status === 500) {
        errorMessage = '服务器内部错误';
    }

    showAlert(errorMessage, 'danger');
}

// 显示警报
function showAlert(message, type = 'info', duration = 5000) {
    const alertId = 'alert-' + Date.now();
    const alertHtml = `
        <div id="${alertId}" class="alert alert-${type} alert-dismissible fade show" role="alert">
            ${message}
            <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
        </div>
    `;

    // 添加到页面顶部
    const alertContainer = document.getElementById('alert-container') || createAlertContainer();
    alertContainer.insertAdjacentHTML('afterbegin', alertHtml);

    // 自动消失
    if (duration > 0) {
        setTimeout(() => {
            const alertElement = document.getElementById(alertId);
            if (alertElement) {
                bootstrap.Alert.getInstance(alertElement)?.close();
            }
        }, duration);
    }
}

// 创建警报容器
function createAlertContainer() {
    const container = document.createElement('div');
    container.id = 'alert-container';
    container.className = 'position-fixed top-0 end-0 p-3';
    container.style.zIndex = '9999';
    document.body.appendChild(container);
    return container;
}

// 格式化文件大小
function formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

// 格式化日期时间
function formatDateTime(dateString) {
    const date = new Date(dateString);
    return date.toLocaleString('zh-CN', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
    });
}

// 防抖函数
function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

// 节流函数
function throttle(func, limit) {
    let inThrottle;
    return function() {
        const args = arguments;
        const context = this;
        if (!inThrottle) {
            func.apply(context, args);
            inThrottle = true;
            setTimeout(() => inThrottle = false, limit);
        }
    }
}

// 验证XML内容
function validateXML(xmlContent) {
    if (!xmlContent || xmlContent.trim() === '') {
        return { isValid: false, error: 'XML内容不能为空' };
    }

    // 简单的XML结构验证
    if (!xmlContent.includes('<?xml')) {
        return { isValid: false, error: '不是有效的XML文件，缺少XML声明' };
    }

    return { isValid: true, error: null };
}

// 导出功能
window.XXEDetection = {
    utils: {
        formatFileSize,
        formatDateTime,
        debounce,
        throttle,
        validateXML
    },
    ui: {
        showAlert,
        initializeTooltips,
        initializePopovers
    }
};