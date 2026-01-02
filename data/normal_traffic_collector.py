import requests
import json
import time
import pandas as pd
from urllib.parse import urljoin


class NormalTrafficCollector:
    def __init__(self, base_url="http://192.168.80.135:8080/"):
        self.base_url = base_url
        self.session = requests.Session()
        self.normal_requests = []

    def login(self):
        """登录bWAPP"""
        login_url = urljoin(self.base_url, "http://192.168.80.135:8080/login.php")
        login_data = {
            "login": "bee",
            "password": "bug",
            "security_level": "0",
            "form": "submit"
        }
        response = self.session.post(login_url, data=login_data)
        if response.status_code == 200:
            print("登录成功")
            return True
        return False

    def collect_normal_traffic(self):
        """收集正常流量"""
        # 正常的XML数据示例
        normal_xml_payloads = [
            '<?xml version="1.0"?><user><name>bee</name><email>bee@example.com</email></user>',
            '<?xml version="1.0"?><product><id>123</id><name>Test Product</name></product>',
            '<?xml version="1.0"?><order><item>book</item><quantity>2</quantity></order>',
            '<?xml version="1.0"?><data><value>normal_data</value></data>',
            '<?xml version="1.0"?><request><type>info</type><content>test</content></request>'
        ]

        # XXE漏洞页面列表
        xxe_pages = [
            "http://192.168.80.135:8080/xxe-1.php",
            "http://192.168.80.135:8080/xxe-2.php",
        ]

        for page in xxe_pages:
            for xml_payload in normal_xml_payloads:
                try:
                    url = urljoin(self.base_url, page)
                    headers = {
                        "Content-Type": "application/xml",
                        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"
                    }

                    response = self.session.post(url, data=xml_payload, headers=headers)

                    # 保存请求信息
                    request_info = {
                        "url": url,
                        "method": "POST",
                        "headers": dict(headers),
                        "body": xml_payload,
                        "label": 0,  # 0表示正常请求
                        "response_status": response.status_code,
                        "timestamp": time.time()
                    }

                    self.normal_requests.append(request_info)
                    print(f"正常请求收集: {page} - 状态码: {response.status_code}")

                    time.sleep(0.5)  # 避免请求过快

                except Exception as e:
                    print(f"请求失败: {e}")

    def save_normal_data(self, filename="normal_traffic.json"):
        """保存正常流量数据"""
        with open(filename, 'w', encoding='utf-8') as f:
            json.dump(self.normal_requests, f, indent=2, ensure_ascii=False)
        print(f"正常流量数据已保存到: {filename}")


# 使用示例
if __name__ == "__main__":
    collector = NormalTrafficCollector()
    if collector.login():
        collector.collect_normal_traffic()
        collector.save_normal_data()