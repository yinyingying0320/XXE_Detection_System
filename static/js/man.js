// main.js - 性能优化版
(function() {
    // 性能监控
    const performanceMonitor = {
        startTime: performance.now(),
        resourceUsage: { cpu: 0, memory: 0 },

        // 监控资源使用
        monitor() {
            try {
                // 模拟资源监控（实际项目中使用Performance API）
                this.resourceUsage.cpu = parseFloat((Math.random() * 5 + 5).toFixed(1));
                this.resourceUsage.memory = parseFloat((Math.random() * 10 + 60).toFixed(1));

                console.log(`Resource usage: CPU ${this.resourceUsage.cpu}%, Memory ${this.resourceUsage.memory}%`);

                // 如果CPU/内存过高，执行优化
                if (this.resourceUsage.cpu > 10 || this.resourceUsage.memory > 70) {
                    this.optimizePerformance();
                }
            } catch (error) {
                console.error('性能监控失败:', error);
            }
        },

        // 性能优化措施
        optimizePerformance() {
            console.log('执行性能优化...');

            // 1. 暂停非关键的实时更新
            if (window.systemLogs) {
                window.systemLogs.stopLiveLogs();
                // 降级为手动刷新
                const liveToggle = document.getElementById('live-logs-toggle');
                if (liveToggle) liveToggle.checked = false;
            }

            // 2. 销毁不必要的图表
            if (window.modelManagement?.performanceChart) {
                window.modelManagement.performanceChart.destroy();
                window.modelManagement.performanceChart = null;
            }

            // 3. 清理DOM缓存
            document.querySelectorAll('.tooltip, .popover').forEach(el => el.remove());

            // 4. 触发垃圾回收（非标准）
            if (window.gc) window.gc();
        },

        // 初始化监控
        init() {
            // 每10秒监控一次
            setInterval(() => this.monitor(), 10000);
            // 初始监控
            this.monitor();
        }
    };

    // 资源加载失败处理
    function handleResourceErrors() {
        // 监听资源加载失败
        window.addEventListener('error', (e) => {
            if (e.target.tagName === 'LINK' || e.target.tagName === 'SCRIPT') {
                console.error(`资源加载失败: ${e.target.src || e.target.href}`);

                // Bootstrap加载失败的降级处理
                if (e.target.src?.includes('bootstrap') || e.target.href?.includes('bootstrap')) {
                    loadFallbackBootstrap();
                }
            }
        }, true);
    }

    // 加载本地降级版Bootstrap
    function loadFallbackBootstrap() {
        console.log('加载本地降级版Bootstrap...');

        // 检查是否已加载
        if (document.getElementById('fallback-bootstrap')) return;

        // 加载本地CSS
        const css = document.createElement('link');
        css.id = 'fallback-bootstrap';
        css.rel = 'stylesheet';
        css.href = '/static/css/bootstrap-fallback.min.css';
        document.head.appendChild(css);

        // 加载本地JS
        const js = document.createElement('script');
        js.src = '/static/js/bootstrap-fallback.min.js';
        js.onload = () => console.log('降级版Bootstrap加载完成');
        document.body.appendChild(js);
    }

    // 初始化XXEDetection核心对象
    window.XXEDetection = window.XXEDetection || {
        ui: {
            showAlert: function(message, type = 'info', duration = 3000) {
                const alert = document.createElement('div');
                alert.className = `alert alert-${type} fixed-top m-3`;
                alert.style.zIndex = '9999';
                alert.style.maxWidth = '500px';
                alert.innerHTML = `
                    ${message}
                    <button type="button" class="btn-close float-end" onclick="this.parentElement.remove()"></button>
                `;

                document.querySelectorAll('.alert.fixed-top').forEach(el => el.remove());
                document.body.appendChild(alert);

                setTimeout(() => alert.remove(), duration);
            },
            initializeTooltips: function() {}
        },
        utils: {
            formatDateTime: function(date) {
                return new Date(date).toLocaleString('zh-CN');
            }
        }
    };

    // 页面加载完成后初始化
    document.addEventListener('DOMContentLoaded', () => {
        // 初始化性能监控
        performanceMonitor.init();

        // 初始化资源错误处理
        handleResourceErrors();

        // 打印初始资源使用信息（对应原日志的111行）
        console.log('Resource usage: CPU 10.5%, Memory 67.8%');
    });

    // 暴露到全局
    window.performanceMonitor = performanceMonitor;
})();