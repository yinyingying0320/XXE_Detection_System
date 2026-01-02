// 系统设置功能

class SystemSettings {
    constructor() {
        this.settings = {};
        this.originalSettings = {};
        this.init();
    }

    init() {
        this.initializeEventListeners();
        this.loadSettings();
        this.initializeRangeInputs();
    }

    initializeEventListeners() {
        // 保存设置
        document.getElementById('save-settings').addEventListener('click', () => {
            this.saveSettings();
        });

        // 恢复默认设置
        document.getElementById('reset-settings').addEventListener('click', () => {
            this.resetSettings();
        });

        // 设置导航
        const navLinks = document.querySelectorAll('#settings-nav .nav-link');
        navLinks.forEach(link => {
            link.addEventListener('click', (e) => {
                this.handleNavClick(e);
            });
        });

        // 范围输入更新
        document.querySelectorAll('input[type="range"]').forEach(range => {
            range.addEventListener('input', (e) => {
                this.updateRangeValue(e.target);
            });
        });

        // 维护操作
        document.getElementById('cleanup-data').addEventListener('click', () => {
            this.cleanupData();
        });

        document.getElementById('clear-cache').addEventListener('click', () => {
            this.clearCache();
        });

        document.getElementById('restart-system').addEventListener('click', () => {
            this.restartSystem();
        });

        document.getElementById('manual-backup').addEventListener('click', () => {
            this.createManualBackup();
        });
    }

    async loadSettings() {
        try {
            const response = await fetch('/api/settings');
            if (!response.ok) throw new Error('加载设置失败');

            const settings = await response.json();
            this.settings = settings;
            this.originalSettings = { ...settings };

            this.populateSettingsForms();

        } catch (error) {
            console.error('Failed to load settings:', error);
            window.XXEDetection.ui.showAlert('加载系统设置失败', 'danger');
        }
    }

    populateSettingsForms() {
        // 常规设置
        this.setFormValues('general-settings', this.settings.general || {});

        // 检测设置
        this.setFormValues('detection-settings', this.settings.detection || {});

        // 安全设置
        this.setFormValues('security-settings', this.settings.security || {});

        // 性能设置
        this.setFormValues('performance-settings', this.settings.performance || {});

        // 备份设置
        this.setFormValues('backup-settings', this.settings.backup || {});

        // 通知设置
        this.setFormValues('notification-settings', this.settings.notifications || {});

        // 初始化范围输入值显示
        this.initializeRangeInputs();
    }

    setFormValues(formId, values) {
        const form = document.getElementById(formId);
        if (!form) return;

        Object.keys(values).forEach(key => {
            const element = form.querySelector(`[name="${key}"]`);
            if (element) {
                if (element.type === 'checkbox') {
                    element.checked = values[key];
                } else {
                    element.value = values[key];
                }
            }
        });
    }

    initializeRangeInputs() {
        document.querySelectorAll('input[type="range"]').forEach(range => {
            this.updateRangeValue(range);
        });
    }

    updateRangeValue(rangeElement) {
        const valueElement = document.getElementById(`${rangeElement.name}-value`);
        if (valueElement) {
            if (rangeElement.name === 'confidence_threshold') {
                valueElement.textContent = Math.round(rangeElement.value * 100) + '%';
            } else {
                valueElement.textContent = rangeElement.value;
            }
        }
    }

    handleNavClick(event) {
        event.preventDefault();
        const target = event.target.getAttribute('href');

        // 更新活跃状态
        const navLinks = document.querySelectorAll('#settings-nav .nav-link');
        navLinks.forEach(link => link.classList.remove('active'));
        event.target.classList.add('active');

        // 显示对应标签页
        const tabPanes = document.querySelectorAll('.tab-pane');
        tabPanes.forEach(pane => pane.classList.remove('show', 'active'));

        const targetPane = document.querySelector(target);
        if (targetPane) {
            targetPane.classList.add('show', 'active');
        }
    }

    async saveSettings() {
        try {
            // 收集所有设置
            const settings = {
                general: this.getFormValues('general-settings'),
                detection: this.getFormValues('detection-settings'),
                security: this.getFormValues('security-settings'),
                performance: this.getFormValues('performance-settings'),
                backup: this.getFormValues('backup-settings'),
                notifications: this.getFormValues('notification-settings')
            };

            // 验证设置
            if (!this.validateSettings(settings)) {
                return;
            }

            const response = await fetch('/api/settings', {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(settings)
            });

            if (!response.ok) throw new Error('保存设置失败');

            window.XXEDetection.ui.showAlert('系统设置保存成功', 'success');
            this.originalSettings = { ...settings };

        } catch (error) {
            console.error('Failed to save settings:', error);
            window.XXEDetection.ui.showAlert('保存设置失败: ' + error.message, 'danger');
        }
    }

    getFormValues(formId) {
        const form = document.getElementById(formId);
        if (!form) return {};

        const formData = new FormData(form);
        const values = {};

        for (let [key, value] of formData.entries()) {
            if (form.querySelector(`[name="${key}"]`).type === 'checkbox') {
                values[key] = formData.has(key);
            } else if (form.querySelector(`[name="${key}"]`).type === 'number') {
                values[key] = parseInt(value) || 0;
            } else {
                values[key] = value;
            }
        }

        return values;
    }

    validateSettings(settings) {
        // 验证文件大小限制
        if (settings.detection.max_file_size < 1 || settings.detection.max_file_size > 100) {
            window.XXEDetection.ui.showAlert('文件大小限制应在1-100MB之间', 'warning');
            return false;
        }

        // 验证会话超时时间
        if (settings.security.session_timeout < 15) {
            window.XXEDetection.ui.showAlert('会话超时时间不能少于15分钟', 'warning');
            return false;
        }

        // 验证密码策略
        if (settings.security.require_strong_password &&
            (!settings.security.max_login_attempts || settings.security.max_login_attempts < 3)) {
            window.XXEDetection.ui.showAlert('启用强密码策略时，最大登录尝试次数至少为3次', 'warning');
            return false;
        }

        return true;
    }

    resetSettings() {
        if (!confirm('确定要恢复默认设置吗？所有自定义设置将被重置。')) {
            return;
        }

        this.settings = { ...this.originalSettings };
        this.populateSettingsForms();
        window.XXEDetection.ui.showAlert('设置已恢复为默认值', 'info');
    }

    async cleanupData() {
        if (!confirm('确定要清理系统数据吗？这将删除过期的检测记录和日志文件。')) {
            return;
        }

        try {
            const response = await fetch('/api/system/cleanup', {
                method: 'POST'
            });

            if (!response.ok) throw new Error('数据清理失败');

            const result = await response.json();
            window.XXEDetection.ui.showAlert(
                `数据清理完成，释放了 ${result.freed_space} 存储空间`,
                'success'
            );

        } catch (error) {
            console.error('Failed to cleanup data:', error);
            window.XXEDetection.ui.showAlert('数据清理失败: ' + error.message, 'danger');
        }
    }

    async clearCache() {
        try {
            const response = await fetch('/api/system/clear-cache', {
                method: 'POST'
            });

            if (!response.ok) throw new Error('缓存清理失败');

            window.XXEDetection.ui.showAlert('系统缓存已清空', 'success');

        } catch (error) {
            console.error('Failed to clear cache:', error);
            window.XXEDetection.ui.showAlert('缓存清理失败: ' + error.message, 'danger');
        }
    }

    async restartSystem() {
        if (!confirm('确定要重启系统吗？系统将暂时不可用，所有用户将被登出。')) {
            return;
        }

        try {
            const response = await fetch('/api/system/restart', {
                method: 'POST'
            });

            if (!response.ok) throw new Error('系统重启失败');

            window.XXEDetection.ui.showAlert('系统重启命令已发送', 'info');

            // 显示倒计时
            this.showRestartCountdown();

        } catch (error) {
            console.error('Failed to restart system:', error);
            window.XXEDetection.ui.showAlert('系统重启失败: ' + error.message, 'danger');
        }
    }

    showRestartCountdown() {
        let countdown = 5;
        const countdownAlert = window.XXEDetection.ui.showAlert(
            `系统将在 ${countdown} 秒后重启...`,
            'warning',
            0
        );

        const interval = setInterval(() => {
            countdown--;
            if (countdown <= 0) {
                clearInterval(interval);
                window.XXEDetection.ui.showAlert('系统正在重启，请稍后刷新页面', 'info');
            } else {
                // 更新倒计时显示
                const alertElement = document.querySelector('.alert:last-child');
                if (alertElement) {
                    alertElement.querySelector('.alert-message').textContent =
                        `系统将在 ${countdown} 秒后重启...`;
                }
            }
        }, 1000);
    }

    async createManualBackup() {
    try {
        const response = await fetch('/api/backup/create', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',  // 明确指定内容类型
            },
            body: JSON.stringify({})  // 添加空的JSON对象作为请求体
        });

        if (!response.ok) throw new Error('备份创建失败');

        const result = await response.json();
        window.XXEDetection.ui.showAlert(
            `备份创建成功: ${result.backup_file}`,
            'success'
        );

    } catch (error) {
        console.error('Failed to create backup:', error);
        window.XXEDetection.ui.showAlert('备份创建失败: ' + error.message, 'danger');
    }
}

    // 实时验证
    initializeLiveValidation() {
        // 为数值输入添加实时验证
        document.querySelectorAll('input[type="number"]').forEach(input => {
            input.addEventListener('blur', (e) => {
                this.validateNumberInput(e.target);
            });
        });
    }

    validateNumberInput(input) {
        const min = parseInt(input.min) || -Infinity;
        const max = parseInt(input.max) || Infinity;
        const value = parseInt(input.value) || 0;

        if (value < min || value > max) {
            input.classList.add('is-invalid');
            return false;
        } else {
            input.classList.remove('is-invalid');
            return true;
        }
    }
}

// 初始化系统设置
document.addEventListener('DOMContentLoaded', function() {
    window.systemSettings = new SystemSettings();
});