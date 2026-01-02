// 单文件检测功能

class DetectionManager {
    constructor() {
        this.editor = null;
        this.currentFile = null;
        this.isDetecting = false;
        this.init();
    }

    init() {
        this.initializeEventListeners();
        this.initializeCodeEditor();
    }

    initializeEventListeners() {
        // 检测按钮
        document.getElementById('detect-btn').addEventListener('click', () => {
            this.startDetection();
        });

        // 文件检测按钮
        document.getElementById('detect-file-btn').addEventListener('click', () => {
            this.startFileDetection();
        });

        // 清空编辑器
        document.getElementById('clear-editor').addEventListener('click', () => {
            this.clearEditor();
        });

        // 文件上传
        document.getElementById('file-upload').addEventListener('change', (e) => {
            this.handleFileUpload(e.target.files[0]);
        });

        // 键盘快捷键
        document.addEventListener('keydown', (e) => {
            if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                e.preventDefault();
                this.startDetection();
            }
        });
    }

    initializeCodeEditor() {
        // 等待ACE编辑器加载
        if (typeof ace === 'undefined') {
            console.error('ACE editor not loaded');
            return;
        }

        const editorElement = document.getElementById('code-editor');
        if (!editorElement) return;

        this.editor = ace.edit('code-editor');
        this.editor.setTheme('ace/theme/chrome');
        this.editor.session.setMode('ace/mode/xml');
        this.editor.setOptions({
            fontSize: '14px',
            showLineNumbers: true,
            showGutter: true,
            showPrintMargin: false,
            wrap: true,
            enableBasicAutocompletion: true,
            enableLiveAutocompletion: true
        });

        // 添加自定义高亮
        this.setupCustomHighlighting();
    }

    // setupCustomHighlighting() {
    //     if (!this.editor) return;
    //
    //     // 定义XXE相关关键词的高亮
    //     const xxeKeywords = [
    //         '!DOCTYPE', '!ENTITY', 'SYSTEM', 'PUBLIC',
    //         'file://', 'http://', 'ftp://', 'php://', 'expect://'
    //     ];
    //
    //     // 这里可以添加更复杂的高亮规则
    //     // 实际实现需要ACE编辑器的扩展
    // }
    setupCustomHighlighting() {
    if (!this.editor) return;

    // 获取当前模式的高亮规则
    const Mode = this.editor.session.getMode();
    const Rules = Mode.getRules();

    // 定义XXE相关关键词的高亮规则
    const xxeKeywords = [
        '!DOCTYPE', '!ENTITY', 'SYSTEM', 'PUBLIC',
        'file://', 'http://', 'ftp://', 'php://', 'expect://'
    ];

    // 添加自定义高亮规则
    Rules.$rules.start.unshift({
        token: 'keyword.xxe',
        regex: `(${xxeKeywords.join('|')})`,
        caseInsensitive: true
    });

    // 添加自定义样式
    const style = document.createElement('style');
    style.textContent = `
        .ace-keyword.ace-xxe {
            color: #ff0000 !important;
            font-weight: bold;
        }
    `;
    document.head.appendChild(style);

    // 重新应用模式以生效
    this.editor.session.setMode(Mode);
}

    // async startDetection() {
    //     if (this.isDetecting) return;
    //
    //     const xmlContent = this.getXMLContent();
    //     const modelType = this.getSelectedModel();
    //
    //     // 验证XML内容
    //     if (!xmlContent.trim()) {
    //         this.showAlert('请输入XML内容', 'warning');
    //         return;
    //     }
    //
    //     this.isDetecting = true;
    //     this.showLoadingState();
    //
    //     try {
    //         const result = await this.sendDetectionRequest(xmlContent, modelType);
    //         this.displayResults(result);
    //     // 检测成功后刷新历史记录
    //     this.refreshHistoryRecords();
    //     } catch (error) {
    //         console.error('Detection failed:', error);
    //         this.showAlert('检测失败: ' + error.message, 'danger');
    //     } finally {
    //         this.isDetecting = false;
    //         this.hideLoadingState();
    //     }
    // }
    //
    // async startFileDetection() {
    //     if (!this.currentFile) {
    //         this.showAlert('请先选择XML文件', 'warning');
    //         return;
    //     }
    //
    //     const modelType = this.getSelectedModel();
    //     this.isDetecting = true;
    //     this.showLoadingState();
    //
    //     try {
    //         const fileContent = await this.readFileContent(this.currentFile);
    //         const result = await this.sendDetectionRequest(fileContent, modelType);
    //         this.displayResults(result);
    //         // 检测成功后刷新历史记录
    //     this.refreshHistoryRecords();
    //     } catch (error) {
    //         console.error('File detection failed:', error);
    //         this.showAlert('文件检测失败: ' + error.message, 'danger');
    //     } finally {
    //         this.isDetecting = false;
    //         this.hideLoadingState();
    //     }
    // }
    async startDetection() {
    if (this.isDetecting) return;

    const xmlContent = this.getXMLContent();
    const modelType = this.getSelectedModel();

    // 验证XML内容
    if (!xmlContent.trim()) {
        this.showAlert('请输入XML内容', 'warning');
        return;
    }

    this.isDetecting = true;
    this.showLoadingState();

    try {
        const result = await this.sendDetectionRequest(xmlContent, modelType);
        this.displayResults(result);
        // 检测成功后刷新历史记录 - 移到try块内
        this.refreshHistoryRecords();
    } catch (error) {
        console.error('Detection failed:', error);
        this.showAlert('检测失败: ' + error.message, 'danger');
    } finally {
        this.isDetecting = false;
        this.hideLoadingState();
    }
}

// 修改startFileDetection方法
async startFileDetection() {
    if (!this.currentFile) {
        this.showAlert('请先选择XML文件', 'warning');
        return;
    }

    const modelType = this.getSelectedModel();
    this.isDetecting = true;
    this.showLoadingState();

    try {
        const fileContent = await this.readFileContent(this.currentFile);
        const result = await this.sendDetectionRequest(fileContent, modelType);
        this.displayResults(result);
        // 检测成功后刷新历史记录 - 移到try块内
        this.refreshHistoryRecords();
    } catch (error) {
        console.error('File detection failed:', error);
        this.showAlert('文件检测失败: ' + error.message, 'danger');
    } finally {
        this.isDetecting = false;
        this.hideLoadingState();
    }
}

    getXMLContent() {
        if (this.editor) {
            return this.editor.getValue();
        } else {
            const editorElement = document.getElementById('code-editor');
            return editorElement ? editorElement.textContent : '';
        }
    }

    getSelectedModel() {
        const selectedModel = document.querySelector('input[name="model-type"]:checked');
        return selectedModel ? selectedModel.value : 'svm';
    }

    async sendDetectionRequest(xmlContent, modelType) {
        console.log('发送检测请求...', { modelType, contentLength: xmlContent.length });

         // 准备请求数据，包含可能的文件名
        // 验证数据
    if (typeof xmlContent !== 'string') {
        throw new Error('XML内容必须是字符串');
    }
    if (!['svm', 'lstm', 'rf'].includes(modelType)) {  // 假设这是有效的模型类型
        throw new Error('无效的模型类型');
    }
     const requestData = {
        xml_content: xmlContent,
        model_type: modelType};
      // 如果是文件检测，添加文件名
    if (this.currentFile) {
        requestData.filename = this.currentFile.name;
    }
         const response = await fetch('/api/detect', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(requestData)
        });

      if (!response.ok) {
            // 尝试获取详细错误信息
            const errorData = await response.json().catch(() => null);
            throw new Error(errorData?.error || `服务器错误: ${response.status}`);
        }

      return await response.json();
    } catch (error) {
        console.error('请求发送失败:', error);
        throw error;
    }



    displayResults(data) {
        console.log('显示检测结果:', data);
        this.showResultSection();

        // 根据实际的predict_single返回结构处理数据
        const result = data.result || {};

        this.renderDetectionResult(result);
        this.renderVulnerabilityDetails(result);
        this.renderRepairSuggestions(result);

        // 在编辑器中高亮显示可疑内容
        this.highlightSuspiciousContent(result);
    }

    showResultSection() {
        document.getElementById('result-section').style.display = 'block';
        document.getElementById('vulnerability-section').style.display = 'block';
        document.getElementById('repair-section').style.display = 'block';
    }

    renderDetectionResult(result) {
        const resultContainer = document.getElementById('detection-result');

        // 根据实际的返回结构访问属性
        const isMalicious = Boolean(result.is_malicious);
        const confidence = Number(result.confidence) || 0;
        const modelType = String(result.model_type || '未知').toUpperCase();
        const features = result.features || {}; // 默认为空对象而非空数组
        const featuresCount = typeof features === 'object' && features !== null
            ? Object.keys(features).length
            : Array.isArray(features) ? features.length : 0;

        // 计算概率（根据置信度）
        const safeProbability = 1 - confidence;
        const vulnerableProbability = confidence;

        const resultHtml = `
            <div class="row">
                <div class="col-md-6">
                    <div class="card ${isMalicious ? 'border-danger' : 'border-success'}">
                        <div class="card-body text-center">
                            <h4 class="card-title">
                                ${isMalicious ?
                                    '<i class="fas fa-exclamation-triangle text-danger me-2"></i>发现XXE漏洞' :
                                    '<i class="fas fa-check-circle text-success me-2"></i>文件安全'
                                }
                            </h4>
                            <p class="card-text">
                                <span class="badge bg-${isMalicious ? 'danger' : 'success'} fs-6">
                                    ${(confidence * 100).toFixed(2)}%
                                </span>
                            </p>
                            <p class="text-muted">使用模型: ${modelType}</p>
                        </div>
                    </div>
                </div>
                <div class="col-md-6">
                    <div class="card">
                        <div class="card-body">
                            <h6>检测详情</h6>
                            <ul class="list-unstyled">
                                <li><strong>检测结果:</strong> ${isMalicious ? '恶意' : '正常'}</li>
                                <li><strong>置信度:</strong> ${(confidence * 100).toFixed(2)}%</li>
                                <li><strong>安全概率:</strong> ${(safeProbability * 100).toFixed(2)}%</li>
                                <li><strong>漏洞概率:</strong> ${(vulnerableProbability * 100).toFixed(2)}%</li>
                                <li><strong>特征数量:</strong> ${featuresCount}</li>
                                ${featuresCount > 0 ? `<li><strong>模型类型:</strong> ${modelType}</li>` : ''}
                            </ul>
                        </div>
                    </div>
                </div>
            </div>
        `;

        resultContainer.innerHTML = resultHtml;
    }

 renderVulnerabilityDetails(result) {
    const container = document.getElementById('vulnerability-details');

    const isMalicious = Boolean(result.is_malicious);
    const confidence = Number(result.confidence) || 0;
    const features = result.features || {}; // 确保默认是对象而非数组

    // 计算特征数量（修复核心：增加特征数量计算逻辑）
    const featuresCount = typeof features === 'object' && features !== null
        ? Object.keys(features).length
        : Array.isArray(features) ? features.length : 0;

    if (isMalicious) {
        container.innerHTML = `
            <div class="alert alert-warning">
                <i class="fas fa-exclamation-triangle me-2"></i>
                <strong>检测到潜在的XXE风险</strong>
                <br>
                <small>置信度: ${(confidence * 100).toFixed(2)}% | 特征数量: ${featuresCount}</small>
                <br><br>
                <strong>可能的风险特征:</strong>
                <ul class="mt-2">
                    ${this.generateRiskFeaturesList(features)}
                </ul>
            </div>
        `;
    } else {
        container.innerHTML = `
            <div class="alert alert-success">
                <i class="fas fa-check-circle me-2"></i>
                <strong>未发现明显的XXE漏洞特征</strong>
                <br>
                <!-- 修复：将原features.length改为featuresCount -->
                <small>置信度: ${(confidence * 100).toFixed(2)}% | 特征数量: ${featuresCount}</small>
                <br><br>
                <strong>检测到的安全特征:</strong>
                <ul class="mt-2">
                    ${this.generateSafeFeaturesList(features)}
                </ul>
            </div>
        `;
    }
}
// 修改generateRiskFeaturesList方法以处理对象类型的features
generateRiskFeaturesList(features) {
    // 检查是否为对象且不为空
    if (typeof features === 'object' && features !== null && Object.keys(features).length > 0) {
        let featuresHtml = '';
        // 遍历对象的键值对
        Object.entries(features).forEach(([key, value]) => {
            // 跳过值为0的特征
            if (value > 0) {
                featuresHtml += `<li>${this.formatFeatureDescription(key)} (值: ${value})</li>`;
            }
        });
        return featuresHtml || '<li>检测到可疑的XML模式</li>';
    }

    // 处理空对象或非对象的情况
    return '<li>基于模型分析检测到恶意模式</li>';
}

// 同步修改generateSafeFeaturesList方法
generateSafeFeaturesList(features) {
    if (typeof features === 'object' && features !== null && Object.keys(features).length > 0) {
        let featuresHtml = '';
        Object.entries(features).forEach(([key, value]) => {
            featuresHtml += `<li>${this.formatFeatureDescription(key)}: ${value > 0 ? '存在' : '不存在'}</li>`;
        });
        return featuresHtml;
    }
    return '<li>XML结构正常，未发现恶意特征</li>';
}


    formatFeatureDescription(feature) {
        const featureMap = {
            'has_doctype': '包含DOCTYPE声明',
            'has_external_entity': '包含外部实体引用',
            'has_system_entity': '包含SYSTEM实体',
            'has_public_entity': '包含PUBLIC实体',
            'has_file_protocol': '包含file://协议',
            'has_http_protocol': '包含http://协议',
            'has_entity_reference': '包含实体引用',
            'nested_entities': '存在嵌套实体',
            'large_entity_count': '实体数量较多',
            'xml_size': 'XML文档大小',
            'entity_depth': '实体嵌套深度',
              'entity_count': '实体数量',
        'has_entity': '包含实体定义',
        'has_external': '包含外部实体',
        'has_external_ref': '包含外部实体引用',
        // 补充其他可能的特征映征
        'file_protocol': '使用file://协议',
        'http_protocol': '使用http://协议'
        };

        return featureMap[feature] || feature;
    }

renderRepairSuggestions(result) {
    const container = document.getElementById('repair-suggestions');
    const isMalicious = Boolean(result.is_malicious);
    const confidence = Number(result.confidence) || 0;
    const features = result.features || {};

    // 基础建议池（所有情况都可能用到）
    const baseSuggestions = [
        '使用安全的XML解析器，禁用外部实体解析',
        '对XML输入进行严格的格式验证',
        '限制XML文档的大小和复杂度',
        '实施白名单机制，只允许预期的XML结构',
        '记录和监控所有XML解析操作'
    ];

    // 根据检测到的特征生成针对性建议
    let specificSuggestions = [];

    // 遍历特征，添加针对性建议
    Object.entries(features).forEach(([key, value]) => {
        if (value <= 0) return; // 只处理有风险的特征

        switch(key) {
            case 'has_doctype':
                specificSuggestions.push('移除不必要的DOCTYPE声明，或严格限制其内容');
                break;
            case 'has_external_entity':
            case 'has_external_ref':
                specificSuggestions.push('禁用外部实体引用，配置解析器拒绝外部资源加载');
                break;
            case 'has_system_entity':
                specificSuggestions.push('禁止使用SYSTEM标识符，避免本地文件系统访问');
                break;
            case 'has_file_protocol':
                specificSuggestions.push('过滤file://协议引用，防止本地文件泄露');
                break;
            case 'has_http_protocol':
                specificSuggestions.push('限制XML中http://协议的外部引用，必要时使用代理验证');
                break;
            case 'large_entity_count':
            case 'entity_count':
                specificSuggestions.push('限制实体定义数量，防止实体注入攻击');
                break;
            case 'nested_entities':
                specificSuggestions.push('禁止嵌套实体定义，降低复杂注入风险');
                break;
        }
    });

    // 组合建议（去重 + 优先级排序）
    let suggestions = [];
    if (isMalicious) {
        // 恶意情况：优先显示针对性建议，再补充基础建议
        suggestions = [...new Set([
            '立即检查并清理所有实体声明和外部引用',
            ...specificSuggestions,
            ...baseSuggestions,
            '考虑使用JSON等更安全的数据格式替代XML'
        ])];
    } else {
        // 安全情况：显示基础安全建议
        suggestions = [...new Set([
            '保持当前安全配置，定期更新XML解析器',
            ...baseSuggestions.filter(s => !s.includes('禁用')), // 移除过于严格的建议
            '持续监控XML输入来源，防止风险特征出现'
        ])];
    }

    // 生成HTML
    let suggestionsHtml = `
        <div class="alert ${isMalicious ? 'alert-danger' : 'alert-info'}">
            <i class="fas fa-lightbulb me-2"></i>
            ${isMalicious ? '风险修复建议' : '安全加固建议'}
            ${isMalicious ? `<small class="ms-2">风险置信度: ${(confidence * 100).toFixed(2)}%</small>` : ''}
        </div>
        <div class="list-group">
    `;

    suggestions.forEach((suggestion, index) => {
        suggestionsHtml += `
            <div class="list-group-item">
                <div class="d-flex w-100 justify-content-between">
                    <h6 class="mb-1">建议 ${index + 1}</h6>
                    <small class="text-muted">${this.getSuggestionPriority(suggestion)}</small>
                </div>
                <p class="mb-1">${suggestion}</p>
            </div>
        `;
    });

    suggestionsHtml += '</div>';
    container.innerHTML = suggestionsHtml;
}

    getSuggestionPriority(suggestion) {
        if (suggestion.includes('禁用') || suggestion.includes('禁止')) {
            return '高优先级';
        } else if (suggestion.includes('限制') || suggestion.includes('验证')) {
            return '中优先级';
        } else {
            return '建议实施';
        }
    }

    highlightSuspiciousContent(result) {
        if (!this.editor) return;

        const isMalicious = Boolean(result.is_malicious);
        if (!isMalicious) {
            this.clearEditorHighlights();
            return;
        }

        // 简单的关键字高亮
        const suspiciousPatterns = [
            '<!DOCTYPE',
            '<!ENTITY',
            'SYSTEM',
            'PUBLIC',
            'file://',
            'http://',
            '&'
        ];

        this.clearEditorHighlights();

        const content = this.editor.getValue();
        suspiciousPatterns.forEach(pattern => {
            let index = content.indexOf(pattern);
            while (index !== -1) {
                this.highlightText(index, pattern.length, 'warning');
                index = content.indexOf(pattern, index + 1);
            }
        });
    }

    highlightText(start, length, severity) {
        if (!this.editor) return;

        const session = this.editor.getSession();
        const range = new ace.Range(0, start, 0, start + length);
        session.addMarker(range, `ace_${severity}`, 'text');
    }

    clearEditorHighlights() {
    if (!this.editor) return;

    const session = this.editor.getSession();
    // 获取所有标记并逐个移除
    const markers = session.getMarkers();
    Object.keys(markers).forEach(markerId => {
        session.removeMarker(markerId);
    });
    }

    async handleFileUpload(file) {
        if (!file) return;

        // 验证文件类型
        if (!file.name.endsWith('.xml') && !file.name.endsWith('.txt')) {
            this.showAlert('请选择XML或文本文件', 'warning');
            return;
        }

        // 验证文件大小
        if (file.size > 10 * 1024 * 1024) { // 10MB
            this.showAlert('文件大小不能超过10MB', 'warning');
            return;
        }

        this.currentFile = file;

        try {
            const content = await this.readFileContent(file);
            this.displayFilePreview(content, file.name);
            this.showAlert(`文件 "${file.name}" 加载成功`, 'success');
        } catch (error) {
            this.showAlert('文件读取失败: ' + error.message, 'danger');
        }
    }

    readFileContent(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = (e) => resolve(e.target.result);
            reader.onerror = (e) => reject(new Error('文件读取失败'));
            reader.readAsText(file);
        });
    }

    displayFilePreview(content, filename) {
        const previewElement = document.getElementById('file-preview');
        if (previewElement) {
            previewElement.textContent = content;
        }

        // 如果编辑器存在，也更新编辑器内容
        if (this.editor) {
            this.editor.setValue(content, -1);
        }
    }

    clearEditor() {
        if (this.editor) {
            this.editor.setValue('', -1);
        } else {
            const editorElement = document.getElementById('code-editor');
            if (editorElement) {
                editorElement.textContent = '';
            }
        }

        this.clearEditorHighlights();
        this.showAlert('编辑器已清空', 'info');
    }

    showLoadingState() {
        const detectBtn = document.getElementById('detect-btn');
        const detectFileBtn = document.getElementById('detect-file-btn');

        if (detectBtn) {
            detectBtn.disabled = true;
            detectBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>检测中...';
        }

        if (detectFileBtn) {
            detectFileBtn.disabled = true;
            detectFileBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>检测中...';
        }
    }

    hideLoadingState() {
        const detectBtn = document.getElementById('detect-btn');
        const detectFileBtn = document.getElementById('detect-file-btn');

        if (detectBtn) {
            detectBtn.disabled = false;
            detectBtn.innerHTML = '<i class="fas fa-search me-1"></i>开始检测';
        }

        if (detectFileBtn) {
            detectFileBtn.disabled = false;
            detectFileBtn.innerHTML = '<i class="fas fa-search me-1"></i>检测文件';
        }
    }

    showAlert(message, type) {
        // 简单的alert实现，你可以替换为更复杂的UI组件
        const alertClass = {
            'success': 'alert-success',
            'warning': 'alert-warning',
            'danger': 'alert-danger',
            'info': 'alert-info'
        }[type] || 'alert-info';

        const alertHtml = `
            <div class="alert ${alertClass} alert-dismissible fade show" role="alert">
                ${message}
                <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
            </div>
        `;

        // 在页面顶部显示alert
        const alertContainer = document.getElementById('alert-container') || this.createAlertContainer();
        alertContainer.innerHTML = alertHtml;

        // 3秒后自动消失
        setTimeout(() => {
            const alert = alertContainer.querySelector('.alert');
            if (alert) {
                alert.remove();
            }
        }, 3000);
    }

    createAlertContainer() {
        const container = document.createElement('div');
        container.id = 'alert-container';
        container.className = 'position-fixed top-0 start-50 translate-middle-x mt-3';
        container.style.zIndex = '9999';
        document.body.appendChild(container);
        return container;
    }

    // 添加刷新历史记录的方法
refreshHistoryRecords() {
    // 检查是否有历史记录管理器
    if (window.historyManager) {
        window.historyManager.loadHistoryData(1); // 刷新第一页历史记录
        this.showAlert('检测成功！历史记录已更新', 'success');}

}
}

// 初始化检测管理器
document.addEventListener('DOMContentLoaded', function() {
    window.detectionManager = new DetectionManager();
});