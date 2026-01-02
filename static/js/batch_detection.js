// 批量检测功能

class BatchDetectionManager {
    constructor() {
        this.files = [];
        this.results = [];
        this.isProcessing = false;
        this.currentIndex = 0;
        this.chart = null;
        this.init();
    }

    init() {
        this.initializeEventListeners();
        this.initializeChart();
    }

    initializeEventListeners() {
        // 文件选择
        document.getElementById('batch-file-upload').addEventListener('change', (e) => {
            this.handleFileSelection(e.target.files);
        });

        // 开始批量检测
        document.getElementById('start-batch-detection').addEventListener('click', () => {
            this.startBatchDetection();
        });

        // 拖放支持
        const dropZone = document.getElementById('batch-file-upload').parentNode;
        dropZone.addEventListener('dragover', (e) => {
            e.preventDefault();
            dropZone.classList.add('bg-light');
        });

        dropZone.addEventListener('dragleave', (e) => {
            e.preventDefault();
            dropZone.classList.remove('bg-light');
        });

        dropZone.addEventListener('drop', (e) => {
            e.preventDefault();
            dropZone.classList.remove('bg-light');
            this.handleFileSelection(e.dataTransfer.files);
        });
    }

    initializeChart() {
        const ctx = document.getElementById('batch-result-chart');
        if (!ctx) return;

        this.chart = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: ['安全文件', '有漏洞文件', '检测失败'],
                datasets: [{
                    data: [0, 0, 0],
                    backgroundColor: [
                        '#28a745',
                        '#dc3545',
                        '#6c757d'
                    ],
                    borderWidth: 2,
                    borderColor: '#fff'
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'bottom'
                    },
                    tooltip: {
                        callbacks: {
                            label: function(context) {
                                const label = context.label || '';
                                const value = context.raw || 0;
                                const total = context.dataset.data.reduce((a, b) => a + b, 0);
                                const percentage = total > 0 ? Math.round((value / total) * 100) : 0;
                                return `${label}: ${value} (${percentage}%)`;
                            }
                        }
                    }
                }
            }
        });
    }

    handleFileSelection(fileList) {
        this.files = Array.from(fileList).filter(file =>
            file.name.endsWith('.xml') || file.name.endsWith('.txt')
        );

        if (this.files.length === 0) {
            window.XXEDetection.ui.showAlert('请选择XML或文本文件', 'warning');
            return;
        }

        this.renderFileList();
        window.XXEDetection.ui.showAlert(`已选择 ${this.files.length} 个文件`, 'success');
    }

    renderFileList() {
        const fileListElement = document.getElementById('file-list');
        if (!fileListElement) return;

        fileListElement.innerHTML = '';

        this.files.forEach((file, index) => {
            const row = document.createElement('tr');
            row.innerHTML = `
                <td>${file.name}</td>
                <td>${window.XXEDetection.utils.formatFileSize(file.size)}</td>
                <td>
                    <span class="badge bg-secondary">等待检测</span>
                </td>
                <td>
                    <div class="progress" style="height: 6px;">
                        <div class="progress-bar" style="width: 0%"></div>
                    </div>
                </td>
                <td>-</td>
                <td>
                    <button class="btn btn-sm btn-outline-danger remove-file" data-index="${index}">
                        <i class="fas fa-times"></i>
                    </button>
                </td>
            `;
            fileListElement.appendChild(row);
        });

        // 添加移除文件事件
        fileListElement.querySelectorAll('.remove-file').forEach(button => {
            button.addEventListener('click', (e) => {
                const index = parseInt(e.target.closest('.remove-file').dataset.index);
                this.removeFile(index);
            });
        });
    }

    removeFile(index) {
        this.files.splice(index, 1);
        this.renderFileList();
    }

    async startBatchDetection() {
    if (this.files.length === 0) {
        window.XXEDetection.ui.showAlert('请先选择要检测的文件', 'warning');
        return;
    }
    if (this.isProcessing) {
        window.XXEDetection.ui.showAlert('检测正在进行中，请稍候', 'info');
        return;
    }

    this.isProcessing = true;
    this.results = [];
    this.currentIndex = 0;
    this.showBatchResultSection();

    // 修复：开始检测前先更新统计（显示总文件数）
    this.updateBatchStats();

    const modelType = document.getElementById('batch-model-type').value;
    for (let i = 0; i < this.files.length; i++) {
        if (!this.isProcessing) break;
        this.currentIndex = i;
        await this.processFile(this.files[i], modelType, i);
        this.updateProgress(i + 1, this.files.length);
    }

    this.isProcessing = false;
    this.updateChart();
    this.updateBatchStats(); // 检测完成后最终更新
    window.XXEDetection.ui.showAlert('批量检测完成', 'success');
}

async processFile(file, modelType, index) {
    this.updateFileStatus(index, 'processing', '检测中...');
    try {
        const content = await this.readFileContent(file);
        const result = await this.sendDetectionRequest(content, modelType, file.name);
        // 存储检测结果
        this.results.push({ file, result, timestamp: new Date() });
        // 基于结果判断漏洞（与统计逻辑一致）
        const isVulnerable = result.result.is_vulnerable || (result.result.confidence || 0) > 0.8;
        this.updateFileStatus(index, isVulnerable ? 'vulnerable' : 'safe',
            isVulnerable ? '有漏洞' : '安全');
    } catch (error) {
        console.error(`[${file.name}] 检测失败:`, error);
        this.updateFileStatus(index, 'error', '检测失败');
        this.results.push({ file, error: error.message, timestamp: new Date() });
    } finally {
        // 修复：无论成功/失败，都更新统计
        this.updateBatchStats();
    }
}
    async readFileContent(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = (e) => resolve(e.target.result);
            reader.onerror = (e) => reject(new Error('文件读取失败'));
            reader.readAsText(file, 'UTF-8');
        });
    }

    async sendDetectionRequest(content, modelType, filename) {
        const response = await fetch('/api/detect', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                xml_content: content,
                model_type: modelType,
                filename: filename
            })
        });

        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        const data = await response.json();

        if (!data.success) {
            throw new Error(data.error || 'Unknown error occurred');
        }

        return data;
    }
    handleDetectionResult(index, result) {
    const { is_vulnerable, confidence = 0 } = result.result;
    // 修正判断逻辑：只要标记为漏洞，或置信度>80%（高风险），均视为有漏洞
    const finalResult = is_vulnerable || confidence > 0.8;
    const statusText = finalResult ? '有漏洞' : '安全';
    const statusType = finalResult ? 'vulnerable' : 'safe';
    this.updateFileStatus(index, statusType, statusText);
    // 同步更新进度条状态（确保颜色与结果一致）
    this.updateProgressBar(index, 100, finalResult);
}

// 单独处理进度条状态
updateProgressBar(index, percentage, isVulnerable) {
    const bar = document.querySelector(`#file-list .progress-bar:nth-child(${index + 1})`);
    if (bar) {
        bar.style.width = `${percentage}%`;
        bar.className = 'progress-bar'; // 清空原有类
        if (percentage < 100) {
            bar.classList.add('bg-warning', 'progress-bar-striped');
        } else {
            bar.classList.add(isVulnerable ? 'bg-danger' : 'bg-success');
        }
    }
}



    updateFileStatus(index, status, message) {
        const rows = document.getElementById('file-list').getElementsByTagName('tr');
        if (index >= rows.length) return;

        const row = rows[index];
        const statusCell = row.cells[2];
        const resultCell = row.cells[4];

        const statusBadges = {
            'processing': 'bg-warning',
            'safe': 'bg-success',
            'vulnerable': 'bg-danger',
            'error': 'bg-secondary'
        };

        statusCell.innerHTML = `<span class="badge ${statusBadges[status]}">${message}</span>`;

        if (status === 'safe' || status === 'vulnerable') {
            const result = this.results[this.results.length - 1];
            const confidence = (result.result.result.confidence * 100).toFixed(1);
            resultCell.innerHTML = `${confidence}%`;
        } else if (status === 'error') {
            resultCell.innerHTML = '<span class="text-muted">-</span>';
        }
    }

    updateProgress(completed, total) {
  const percentage = Math.round((completed / total) * 100);

  // 更新总体进度
  const progressBars = document.querySelectorAll('#file-list .progress-bar');
  progressBars.forEach((bar, index) => {
    if (index < completed) {
      bar.style.width = '100%';
      bar.classList.remove('bg-warning', 'bg-success', 'bg-danger', 'bg-secondary');
      // 确保使用正确的结果状态设置进度条颜色
      if (index < this.results.length) {
        if (this.results[index].error) {
          bar.classList.add('bg-secondary');
        } else if (this.results[index].result?.result?.is_vulnerable) {
          bar.classList.add('bg-danger');
        } else {
          bar.classList.add('bg-success');
        }
      } else {
        bar.classList.add('bg-secondary');
      }
    } else if (index === completed) {
      bar.style.width = '50%';
      bar.className = 'progress-bar bg-warning progress-bar-striped progress-bar-animated';
    } else {
      bar.style.width = '0%';
      bar.className = 'progress-bar';
    }
  });

  // 更新统计信息
  this.updateBatchStats();
}

updateBatchStats() {
    // 1. 基于实际选择的文件和检测结果计算统计值
    const totalFiles = this.files.length; // 总文件数 = 选择的文件总数
    const completedFiles = this.results.length; // 已完成数 = 检测结果数
    // 安全文件：有结果且无漏洞（含高置信度判断）
    const safeFiles = this.results.filter(r =>
        r.result && !r.result.result.is_vulnerable &&
        (r.result.result.confidence || 0) <= 0.8
    ).length;
    // 漏洞文件：有结果且标记为漏洞 或 置信度>80%
    const vulnerableFiles = this.results.filter(r =>
        r.result && (r.result.result.is_vulnerable ||
        (r.result.result.confidence || 0) > 0.8)
    ).length;
    // 完成率：避免总文件数为0时出现NaN
    const detectionRate = totalFiles > 0 ? Math.round((completedFiles / totalFiles) * 100) : 0;

    // 2. 关键修复：添加 DOM 元素存在性检查，避免空指针错误
    const totalEl = document.getElementById('total-files');
    if (totalEl) totalEl.textContent = totalFiles;

    const safeEl = document.getElementById('safe-files');
    if (safeEl) safeEl.textContent = safeFiles;

    const vulnerableEl = document.getElementById('vulnerable-files');
    if (vulnerableEl) vulnerableEl.textContent = vulnerableFiles;

    const rateEl = document.getElementById('detection-rate');
    if (rateEl) rateEl.textContent = detectionRate + '%';
}

updateStatsUI(stats) {
    // 更新数字统计（添加存在性检查）
    const totalEl = document.querySelector('.total-files');
    if (totalEl) totalEl.textContent = stats.total;

    const safeEl = document.querySelector('.safe-files');
    if (safeEl) safeEl.textContent = stats.safeCount;

    const vulnerableEl = document.querySelector('.vulnerable-files');
    if (vulnerableEl) vulnerableEl.textContent = stats.vulnerableCount;

    const completionEl = document.querySelector('.completion-rate');
    if (completionEl) completionEl.textContent = stats.completionRate;

    // 修复环形图渲染（按实际比例分配颜色）
    const vulnerableRatio = stats.total > 0 ? stats.vulnerableCount / stats.total : 0;
    const safeRatio = stats.total > 0 ? stats.safeCount / stats.total : 0;

    // 修复图表实例引用错误（原代码中图表实例是 this.chart 而非 this.statsChart）
    if (this.chart) {  // 这里原来是 this.statsChart，与初始化的 this.chart 不一致
        this.chart.data.datasets[0].data = [
            safeRatio * 100,       // 安全文件占比（绿色）- 注意顺序与 labels 对应
            vulnerableRatio * 100, // 有漏洞文件占比（红色）
            (1 - vulnerableRatio - safeRatio) * 100 // 未完成/失败（灰色）
        ];
        this.chart.update();
    }
}

    updateChart() {
    if (!this.chart) return;
    // 与统计逻辑一致的计算方式
    const safeFiles = this.results.filter(r =>
        r.result && !r.result.result.is_vulnerable && (r.result.result.confidence || 0) <= 0.8
    ).length;
    const vulnerableFiles = this.results.filter(r =>
        r.result && (r.result.result.is_vulnerable || (r.result.result.confidence || 0) > 0.8)
    ).length;
    const failedFiles = this.results.filter(r => r.error).length;
    // 更新图表数据（与 labels 顺序：安全、漏洞、失败 对应）
    this.chart.data.datasets[0].data = [safeFiles, vulnerableFiles, failedFiles];
    this.chart.update();
}

    showBatchResultSection() {
        document.getElementById('batch-result-section').style.display = 'block';
    }

    // 导出结果
    exportResults() {
        if (this.results.length === 0) {
            window.XXEDetection.ui.showAlert('没有可导出的结果', 'warning');
            return;
        }

        const exportData = {
            timestamp: new Date().toISOString(),
            total_files: this.files.length,
            results: this.results.map(result => ({
                filename: result.file.name,
                size: result.file.size,
                result: result.result ? {
                    is_vulnerable: result.result.result.is_vulnerable,
                    confidence: result.result.result.confidence,
                    model_used: result.result.result.model_used
                } : null,
                error: result.error,
                timestamp: result.timestamp
            }))
        };

        const dataStr = JSON.stringify(exportData, null, 2);
        const dataBlob = new Blob([dataStr], { type: 'application/json' });

        const link = document.createElement('a');
        link.href = URL.createObjectURL(dataBlob);
        link.download = `xxe_detection_results_${new Date().getTime()}.json`;
        link.click();

        window.XXEDetection.ui.showAlert('结果导出成功', 'success');
    }

    // 停止检测
    stopDetection() {
        this.isProcessing = false;
        window.XXEDetection.ui.showAlert('检测已停止', 'info');
    }
}

// 初始化批量检测管理器
document.addEventListener('DOMContentLoaded', function() {
    window.batchDetectionManager = new BatchDetectionManager();

    // 添加快捷键
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && window.batchDetectionManager.isProcessing) {
            window.batchDetectionManager.stopDetection();
        }
    });
});