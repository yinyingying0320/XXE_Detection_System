// 代码编辑器增强功能

class CodeEditorManager {
    constructor() {
        this.editor = null;
        this.vulnerabilityMarkers = [];
        this.init();
    }

    init() {
        this.waitForAce().then(() => {
            this.initializeEditor();
            this.setupEventListeners();
        });
    }

    waitForAce() {
        return new Promise((resolve) => {
            if (typeof ace !== 'undefined') {
                resolve();
            } else {
                const checkInterval = setInterval(() => {
                    if (typeof ace !== 'undefined') {
                        clearInterval(checkInterval);
                        resolve();
                    }
                }, 100);
            }
        });
    }

    initializeEditor() {
        const editorElement = document.getElementById('code-editor');
        if (!editorElement) return;

        this.editor = ace.edit('code-editor');
        this.configureEditor();
        this.setupCustomMode();
    }

    configureEditor() {
        this.editor.setTheme('ace/theme/chrome');
        this.editor.session.setMode('ace/mode/xml');

        this.editor.setOptions({
            fontSize: '14px',
            showLineNumbers: true,
            showGutter: true,
            showPrintMargin: false,
            wrap: true,
            enableBasicAutocompletion: true,
            enableLiveAutocompletion: true,
            enableSnippets: true,
            highlightActiveLine: true,
            highlightSelectedWord: true,
            readOnly: false,
            cursorStyle: 'smooth',
            mergeUndoDeltas: true,
            behavioursEnabled: true,
            wrapBehavioursEnabled: true,
            autoScrollEditorIntoView: true
        });

        // 设置会话选项
        const session = this.editor.getSession();
        session.setTabSize(2);
        session.setUseSoftTabs(true);
        session.setUseWrapMode(true);
        session.setWrapLimitRange(80, 80);
    }

    setupCustomMode() {
    // 自定义XML模式的XXE关键词高亮
    try {
        // 尝试不同的引入方式
        const xmlModeModule = ace.require('ace/mode/xml') || ace.require('ace/mode/xml_mode');

        if (xmlModeModule && xmlModeModule.Mode) {
            const XmlMode = xmlModeModule.Mode;
            // 可以在这里扩展XML模式来高亮XXE相关关键词
            // 例如:
            // const HighlightRules = XmlMode.prototype.$highlightRules;
            // 扩展高亮规则...
        } else {
            console.warn('XML模式模块不完整，无法扩展');
        }
    } catch (error) {
        console.error('加载XML模式失败:', error);
        // 可以选择忽略此功能，或提供备选方案
    }
}

    setupEventListeners() {
        if (!this.editor) return;

        // 内容变化事件
        this.editor.session.on('change', window.XXEDetection.utils.debounce(() => {
            this.onContentChange();
        }, 500));

        // 选择变化事件
        this.editor.session.selection.on('changeCursor', () => {
            this.onCursorChange();
        });

        // 快捷键
        this.editor.commands.addCommand({
            name: 'formatXML',
            bindKey: { win: 'Ctrl-Shift-F', mac: 'Command-Shift-F' },
            exec: () => {
                this.formatXML();
            },
            readOnly: false
        });

        this.editor.commands.addCommand({
            name: 'quickDetection',
            bindKey: { win: 'Ctrl-Enter', mac: 'Command-Enter' },
            exec: () => {
                this.triggerQuickDetection();
            },
            readOnly: false
        });
    }

    onContentChange() {
        // 内容变化时的处理
        this.clearVulnerabilityMarkers();

        // 可以在这里添加实时语法检查
        this.performBasicValidation();
    }

    onCursorChange() {
        // 光标位置变化时的处理
        const cursor = this.editor.selection.getCursor();
        this.updateLineInfo(cursor);
    }

    performBasicValidation() {
        if (!this.editor) return;

        const content = this.editor.getValue();

        // 基本的XML结构验证
        if (content.includes('<!ENTITY') && !content.includes('<!DOCTYPE')) {
            this.showInlineWarning('ENTITY声明通常需要在DOCTYPE内部使用');
        }

        // 检测危险协议
        const dangerousProtocols = ['file://', 'php://', 'expect://'];
        dangerousProtocols.forEach(protocol => {
            if (content.includes(protocol)) {
                this.showInlineWarning(`检测到危险协议: ${protocol}`);
            }
        });
    }

    showInlineWarning(message) {
        // 在编辑器中显示行内警告
        // 实际实现需要更复杂的ACE编辑器标记系统
        console.log('Validation Warning:', message);
    }

    formatXML() {
        if (!this.editor) return;

        const content = this.editor.getValue();
        try {
            const formatted = this.prettyPrintXML(content);
            this.editor.setValue(formatted, -1);
            window.XXEDetection.ui.showAlert('XML格式已美化', 'success');
        } catch (error) {
            window.XXEDetection.ui.showAlert('XML格式美化失败: ' + error.message, 'warning');
        }
    }

    prettyPrintXML(xml) {
        // 简单的XML美化函数
        const PADDING = ' '.repeat(2);
        const reg = /(>)(<)(\/*)/g;
        let formatted = '';
        let pad = 0;

        xml = xml.replace(reg, '$1\r\n$2$3');

        xml.split('\r\n').forEach((node) => {
            let indent = 0;
            if (node.match(/.+<\/\w[^>]*>$/)) {
                indent = 0;
            } else if (node.match(/^<\/\w/) && pad !== 0) {
                pad -= 1;
            } else if (node.match(/^<\w[^>]*[^\/]>.*$/)) {
                indent = 1;
            } else {
                indent = 0;
            }

            formatted += PADDING.repeat(pad) + node + '\r\n';
            pad += indent;
        });

        return formatted;
    }

    triggerQuickDetection() {
        // 触发快速检测
        if (window.detectionManager) {
            window.detectionManager.startDetection();
        }
    }

    highlightVulnerabilities(vulnerabilities) {
        if (!this.editor) return;

        this.clearVulnerabilityMarkers();

        vulnerabilities.forEach(vuln => {
            this.addVulnerabilityMarker(vuln);
        });
    }

    addVulnerabilityMarker(vulnerability) {
        if (!this.editor) return;

        const session = this.editor.getSession();
        const range = new ace.Range(
            vulnerability.line_number - 1,
            vulnerability.start_position,
            vulnerability.line_number - 1,
            vulnerability.end_position
        );

        const markerClass = `ace_vulnerability_${vulnerability.severity}`;
        const markerId = session.addMarker(range, markerClass, 'text', true);

        this.vulnerabilityMarkers.push({
            id: markerId,
            line: vulnerability.line_number - 1,
            vulnerability: vulnerability
        });

        // 添加行号装饰
        session.addGutterDecoration(vulnerability.line_number - 1, `ace_${this.getSeverityClass(vulnerability.severity)}`);
    }

    clearVulnerabilityMarkers() {
        if (!this.editor) return;

        const session = this.editor.getSession();

        // 清除标记
        this.vulnerabilityMarkers.forEach(marker => {
            session.removeMarker(marker.id);
            session.removeGutterDecoration(marker.line, `ace_${this.getSeverityClass(marker.vulnerability.severity)}`);
        });

        this.vulnerabilityMarkers = [];
    }

    getSeverityClass(severity) {
        const classes = {
            '高危': 'error',
            '中危': 'warning',
            '低危': 'info'
        };
        return classes[severity] || 'info';
    }

    updateLineInfo(cursor) {
        // 更新行号信息显示
        const lineInfo = document.getElementById('line-info');
        if (lineInfo) {
            lineInfo.textContent = `行: ${cursor.row + 1}, 列: ${cursor.column + 1}`;
        }
    }

    // 公共方法
    getContent() {
        return this.editor ? this.editor.getValue() : '';
    }

    setContent(content) {
        if (this.editor) {
            this.editor.setValue(content, -1);
        }
    }

    clearContent() {
        this.setContent('');
        this.clearVulnerabilityMarkers();
    }

    // 搜索功能
    findText(pattern) {
        if (!this.editor) return;

        const session = this.editor.getSession();
        session.$search.set({
            needle: pattern,
            backwards: false,
            wrap: true,
            caseSensitive: false,
            wholeWord: false,
            regExp: false
        });

        session.findNext();
    }

    // 替换功能
    replaceText(pattern, replacement) {
        if (!this.editor) return;

        const session = this.editor.getSession();
        session.$search.set({
            needle: pattern,
            replacement: replacement,
            preserveCase: false
        });

        session.replace(replacement);
    }
}

// 初始化代码编辑器管理器
document.addEventListener('DOMContentLoaded', function() {
    window.codeEditorManager = new CodeEditorManager();
});