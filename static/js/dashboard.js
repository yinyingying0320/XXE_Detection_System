// 等待DOM加载完成
document.addEventListener('DOMContentLoaded', function() {
    // 获取表格tbody元素
    const tableBody = document.getElementById('recent-detections');

    // 刷新按钮事件监听
    const refreshBtn = document.querySelector('.btn-group .btn');
    refreshBtn.addEventListener('click', loadRecentDetections);

    // 初始加载数据
    loadRecentDetections();
});

/**
 * 加载最近检测记录
 */
function loadRecentDetections() {
    const tableBody = document.getElementById('recent-detections');

    // 显示加载状态
    tableBody.innerHTML = '<tr><td colspan="6" class="text-center">加载中...</td></tr>';

    // 从后端API获取数据（这里假设后端有一个获取最近记录的API）
    fetch('/api/recent_detections')
        .then(response => {
            if (!response.ok) {
                throw new Error('网络响应不正常');
            }
            return response.json();
        })
        .then(data => {
            // 清空表格
            tableBody.innerHTML = '';

            if (data.length === 0) {
                tableBody.innerHTML = '<tr><td colspan="6" class="text-center">暂无检测记录</td></tr>';
                return;
            }

            // 填充表格数据
            data.forEach(record => {
                const row = document.createElement('tr');

                // 根据检测结果设置不同的样式
                const resultClass = record.result === '有漏洞' ? 'text-danger' : 'text-success';

                row.innerHTML = `
                    <td>${escapeHtml(record.filename)}</td>
                    <td class="${resultClass}">${escapeHtml(record.result)}</td>
                    <td>${escapeHtml(record.confidence)}</td>
                    <td>${escapeHtml(record.model)}</td>
                    <td>${escapeHtml(formatDateTime(record.detection_time))}</td>
                    <td>
                        <a href="/history/detail/${escapeHtml(record.id)}" class="btn btn-sm btn-info">详情</a>
                    </td>
                `;

                tableBody.appendChild(row);
            });
        })
        .catch(error => {
            console.error('加载检测记录失败:', error);
            tableBody.innerHTML = '<tr><td colspan="6" class="text-center text-danger">加载失败，请重试</td></tr>';
        });
}

/**
 * 格式化日期时间
 * @param {string} datetime - 原始日期时间字符串
 * @returns {string} 格式化后的日期时间
 */
function formatDateTime(datetime) {
    const date = new Date(datetime);
    return date.toLocaleString('zh-CN', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
    });
}

/**
 * HTML转义，防止XSS攻击
 * @param {string} str - 需要转义的字符串
 * @returns {string} 转义后的字符串
 */
function escapeHtml(str) {
    if (!str) return '';
    return str.toString()
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}