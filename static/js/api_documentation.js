// API文档页面功能

class APIDocumentation {
    constructor() {
        this.init();
    }

    init() {
        this.initializeEventListeners();
        this.initializeScrollSpy();
        this.loadAPITestInterface();
    }

    initializeEventListeners() {
        // 下载Postman集合
        document.getElementById('download-postman').addEventListener('click', () => {
            this.downloadPostmanCollection();
        });

        // API测试
        document.getElementById('test-api').addEventListener('click', () => {
            this.showAPITestInterface();
        });

        // 代码示例标签切换
        const pythonTabs = document.querySelectorAll('#pythonTabs .nav-link');
        pythonTabs.forEach(tab => {
            tab.addEventListener('click', (e) => {
                this.highlightActiveTab(e.target);
            });
        });
    }

    initializeScrollSpy() {
        // 初始化滚动监听
        const apiNav = document.getElementById('api-nav');
        const sections = document.querySelectorAll('section');

        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    const id = entry.target.getAttribute('id');
                    this.updateActiveNavLink(id);
                }
            });
        }, { threshold: 0.5 });

        sections.forEach(section => {
            observer.observe(section);
        });
    }

    updateActiveNavLink(activeId) {
        const navLinks = document.querySelectorAll('#api-nav .nav-link');
        navLinks.forEach(link => {
            link.classList.remove('active');
            if (link.getAttribute('href') === `#${activeId}`) {
                link.classList.add('active');
            }
        });
    }

    highlightActiveTab(activeTab) {
        const tabs = activeTab.closest('.nav').querySelectorAll('.nav-link');
        tabs.forEach(tab => {
            tab.classList.remove('active');
        });
        activeTab.classList.add('active');
    }

    downloadPostmanCollection() {
        // 创建Postman集合数据
        const collection = {
            info: {
                name: "XXE漏洞检测系统 API",
                description: "XXE漏洞检测系统的完整API集合",
                schema: "https://schema.getpostman.com/json/collection/v2.1.0/collection.json"
            },
            item: [
                {
                    name: "身份验证",
                    item: [
                        {
                            name: "用户登录",
                            request: {
                                method: "POST",
                                header: [
                                    {
                                        key: "Content-Type",
                                        value: "application/json"
                                    }
                                ],
                                url: {
                                    raw: "{{ request.host_url }}api/auth/login",
                                    host: ["{{ request.host_url }}api"],
                                    path: ["auth", "login"]
                                },
                                body: {
                                    mode: "raw",
                                    raw: JSON.stringify({
                                        username: "your_username",
                                        password: "your_password"
                                    }, null, 2)
                                }
                            }
                        }
                    ]
                },
                {
                    name: "漏洞检测",
                    item: [
                        {
                            name: "单文件检测",
                            request: {
                                method: "POST",
                                header: [
                                    {
                                        key: "Content-Type",
                                        value: "application/json"
                                    },
                                    {
                                        key: "Authorization",
                                        value: "Bearer {{token}}"
                                    }
                                ],
                                url: {
                                    raw: "{{ request.host_url }}api/detect",
                                    host: ["{{ request.host_url }}api"],
                                    path: ["detect"]
                                },
                                body: {
                                    mode: "raw",
                                    raw: JSON.stringify({
                                        xml_content: "<?xml version=\"1.0\"?><!DOCTYPE test [<!ENTITY xxe SYSTEM \"file:///etc/passwd\">]><test>&xxe;</test>",
                                        model_type: "svm"
                                    }, null, 2)
                                }
                            }
                        }
                    ]
                }
            ]
        };

        // 创建下载
        const dataStr = JSON.stringify(collection, null, 2);
        const dataBlob = new Blob([dataStr], { type: 'application/json' });

        const link = document.createElement('a');
        link.href = URL.createObjectURL(dataBlob);
        link.download = 'XXE_Detection_API.postman_collection.json';
        link.click();

        window.XXEDetection.ui.showAlert('Postman集合下载成功', 'success');
    }

    showAPITestInterface() {
        // 创建API测试界面
        const testInterface = `
            <div class="modal fade" id="apiTestModal" tabindex="-1">
                <div class="modal-dialog modal-lg">
                    <div class="modal-content">
                        <div class="modal-header">
                            <h5 class="modal-title">API测试工具</h5>
                            <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
                        </div>
                        <div class="modal-body">
                            <div class="mb-3">
                                <label class="form-label">选择API端点</label>
                                <select class="form-select" id="api-endpoint">
                                    <option value="/api/detect">单文件检测</option>
                                    <option value="/api/batch-detect">批量检测</option>
                                    <option value="/api/auth/login">用户登录</option>
                                    <option value="/api/history">检测历史</option>
                                </select>
                            </div>

                            <div class="mb-3">
                                <label class="form-label">请求头</label>
                                <textarea class="form-control" id="request-headers" rows="3">{
    "Content-Type": "application/json",
    "Authorization": "Bearer your_token_here"
}</textarea>
                            </div>

                            <div class="mb-3">
                                <label class="form-label">请求体</label>
                                <textarea class="form-control" id="request-body" rows="6">{
    "xml_content": "<?xml version=\"1.0\"?><!DOCTYPE test [<!ENTITY xxe SYSTEM \"file:///etc/passwd\">]><test>&xxe;</test>",
    "model_type": "svm"
}</textarea>
                            </div>

                            <div class="mb-3">
                                <label class="form-label">响应结果</label>
                                <pre class="bg-light p-3" id="response-result" style="min-height: 200px; max-height: 400px; overflow: auto;">等待请求...</pre>
                            </div>
                        </div>
                        <div class="modal-footer">
                            <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">关闭</button>
                            <button type="button" class="btn btn-primary" id="send-request">发送请求</button>
                        </div>
                    </div>
                </div>
            </div>
        `;

        // 添加到页面
        if (!document.getElementById('apiTestModal')) {
            document.body.insertAdjacentHTML('beforeend', testInterface);
        }

        const modal = new bootstrap.Modal(document.getElementById('apiTestModal'));
        modal.show();

        // 添加请求事件
        document.getElementById('send-request').addEventListener('click', () => {
            this.sendTestRequest();
        });
    }

    async sendTestRequest() {
        const endpoint = document.getElementById('api-endpoint').value;
        const headersText = document.getElementById('request-headers').value;
        const bodyText = document.getElementById('request-body').value;
        const resultElement = document.getElementById('response-result');

        try {
            // 解析请求头
            const headers = JSON.parse(headersText);

            // 解析请求体
            const body = bodyText ? JSON.parse(bodyText) : null;

            resultElement.textContent = '发送请求中...';
            resultElement.className = 'bg-light p-3';

            const response = await fetch(endpoint, {
                method: 'POST',
                headers: headers,
                body: body ? JSON.stringify(body) : null
            });

            const result = await response.json();

            resultElement.textContent = JSON.stringify(result, null, 2);
            resultElement.className = response.ok ? 'bg-success text-white p-3' : 'bg-danger text-white p-3';

        } catch (error) {
            resultElement.textContent = `错误: ${error.message}`;
            resultElement.className = 'bg-danger text-white p-3';
        }
    }

    loadAPITestInterface() {
        // 在页面加载时预加载测试界面所需资源
    }
}

// 初始化API文档
document.addEventListener('DOMContentLoaded', function() {
    window.apiDocumentation = new APIDocumentation();
});