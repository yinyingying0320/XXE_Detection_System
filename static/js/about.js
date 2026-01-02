// 关于页面功能

class AboutPage {
    constructor() {
        this.init();
    }

    init() {
        this.initializeEventListeners();
        this.loadSystemStats();
        this.initializeAnimations();
    }

    initializeEventListeners() {
        // 可以添加页面特定的交互事件
    }

    async loadSystemStats() {
        try {
            const response = await fetch('/api/system/stats');
            if (!response.ok) throw new Error('加载系统统计失败');

            const stats = await response.json();
            this.updateStatsDisplay(stats);

        } catch (error) {
            console.error('Failed to load system stats:', error);
        }
    }

    updateStatsDisplay(stats) {
        // 总检测次数
        const totalDetections = document.getElementById('total-detections');
        if (totalDetections) {
            this.animateCounter(totalDetections, stats.total_detections || 0);
        }

        // 发现漏洞数
        const vulnerabilitiesFound = document.getElementById('vulnerabilities-found');
        if (vulnerabilitiesFound) {
            this.animateCounter(vulnerabilitiesFound, stats.vulnerabilities_found || 0);
        }

        // 用户数量
        const usersCount = document.getElementById('users-count');
        if (usersCount) {
            this.animateCounter(usersCount, stats.users_count || 0);
        }

        // 系统运行时间
        const systemUptime = document.getElementById('system-uptime');
        if (systemUptime) {
            systemUptime.textContent = stats.system_uptime || '0';
        }
    }

    animateCounter(element, targetValue) {
        const duration = 2000; // 2秒
        const stepTime = 50; // 每50ms更新一次
        const steps = duration / stepTime;
        const increment = targetValue / steps;
        let currentValue = 0;

        const timer = setInterval(() => {
            currentValue += increment;
            if (currentValue >= targetValue) {
                element.textContent = this.formatNumber(targetValue);
                clearInterval(timer);
            } else {
                element.textContent = this.formatNumber(Math.floor(currentValue));
            }
        }, stepTime);
    }

    formatNumber(num) {
        if (num >= 1000000) {
            return (num / 1000000).toFixed(1) + 'M';
        } else if (num >= 1000) {
            return (num / 1000).toFixed(1) + 'K';
        }
        return num.toString();
    }

    initializeAnimations() {
        // 初始化时间线动画
        this.initializeTimelineAnimation();

        // 初始化卡片悬停效果
        this.initializeCardHoverEffects();
    }

    initializeTimelineAnimation() {
        const timelineItems = document.querySelectorAll('.timeline-item');

        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.style.opacity = '1';
                    entry.target.style.transform = 'translateX(0)';
                }
            });
        }, { threshold: 0.5 });

        timelineItems.forEach((item, index) => {
            item.style.opacity = '0';
            item.style.transform = 'translateX(-50px)';
            item.style.transition = `opacity 0.5s ease ${index * 0.2}s, transform 0.5s ease ${index * 0.2}s`;
            observer.observe(item);
        });
    }

    initializeCardHoverEffects() {
        const cards = document.querySelectorAll('.card');

        cards.forEach(card => {
            card.addEventListener('mouseenter', () => {
                card.style.transform = 'translateY(-5px)';
                card.style.transition = 'transform 0.3s ease';
            });

            card.addEventListener('mouseleave', () => {
                card.style.transform = 'translateY(0)';
            });
        });
    }

    // 系统健康检查
    async performHealthCheck() {
        try {
            const response = await fetch('/api/system/health');
            if (!response.ok) throw new Error('健康检查失败');

            const health = await response.json();
            this.displayHealthStatus(health);

        } catch (error) {
            console.error('Health check failed:', error);
        }
    }

    displayHealthStatus(health) {
        // 可以在这里显示系统健康状态
        console.log('System health:', health);
    }
}

// 初始化关于页面
document.addEventListener('DOMContentLoaded', function() {
    window.aboutPage = new AboutPage();
});