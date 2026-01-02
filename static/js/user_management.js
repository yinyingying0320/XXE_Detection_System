// 用户管理功能

class UserManagement {
    constructor() {
        this.users = [];
        this.selectedUsers = new Set();
        this.currentPage = 1;
        this.totalPages = 1;
        this.init();
    }

    init() {
        this.initializeEventListeners();
        this.loadUsers();
        this.loadUserStats();
    }

    initializeEventListeners() {
        // 添加用户
        document.getElementById('add-user').addEventListener('click', () => {
            this.showUserModal();
        });

        // 导出用户
        document.getElementById('export-users').addEventListener('click', () => {
            this.exportUsers();
        });

        // 保存用户
        document.getElementById('save-user').addEventListener('click', () => {
            this.saveUser();
        });

        // 全选/取消全选
        document.getElementById('select-all').addEventListener('change', (e) => {
            this.toggleSelectAll(e.target.checked);
        });

        // 批量操作
        document.getElementById('bulk-activate').addEventListener('click', () => {
            this.bulkActivate();
        });

        document.getElementById('bulk-deactivate').addEventListener('click', () => {
            this.bulkDeactivate();
        });

        document.getElementById('bulk-delete').addEventListener('click', () => {
            this.bulkDelete();
        });

        // 密码确认验证
        document.getElementById('confirm_password').addEventListener('input', (e) => {
            this.validatePasswordConfirmation();
        });
    }

    async loadUsers(page = 1) {
        try {
            const response = await fetch(`/api/users?page=${page}`);
            if (!response.ok) throw new Error('加载用户列表失败');

            const data = await response.json();
            this.users = data.users;
            this.currentPage = data.current_page;
            this.totalPages = data.total_pages;

            this.renderUsersTable();
            this.updatePagination();

        } catch (error) {
            console.error('Failed to load users:', error);
            window.XXEDetection.ui.showAlert('加载用户列表失败', 'danger');
        }
    }

    async loadUserStats() {
        try {
            const response = await fetch('/api/users/stats');
            if (!response.ok) throw new Error('加载用户统计失败');

            const stats = await response.json();
            this.updateStatsDisplay(stats);

        } catch (error) {
            console.error('Failed to load user stats:', error);
        }
    }

    updateStatsDisplay(stats) {
        document.getElementById('total-users').textContent = stats.total_users || 0;
        document.getElementById('active-users').textContent = stats.active_users || 0;
        document.getElementById('admin-users').textContent = stats.admin_users || 0;
        document.getElementById('today-logins').textContent = stats.today_logins || 0;
    }

    renderUsersTable() {
        const tbody = document.getElementById('users-list');
        if (!tbody) return;

        if (this.users.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="10" class="text-center text-muted py-4">
                        <i class="fas fa-users fa-3x mb-3"></i>
                        <p>暂无用户数据</p>
                    </td>
                </tr>
            `;
            return;
        }

        tbody.innerHTML = this.users.map(user => `
            <tr>
                <td>
                    <input type="checkbox" class="user-checkbox" value="${user.id}" 
                           ${this.selectedUsers.has(user.id) ? 'checked' : ''}>
                </td>
                <td>${user.id}</td>
                <td>
                    <div class="d-flex align-items-center">
                        <div class="avatar-sm bg-primary rounded-circle d-flex align-items-center justify-content-center me-2"
                             style="width: 32px; height: 32px;">
                            <span class="text-white fw-bold">${user.username.charAt(0).toUpperCase()}</span>
                        </div>
                        <div>
                            <strong>${user.username}</strong>
                            ${user.role === 'admin' ? 
                                '<i class="fas fa-crown text-warning ms-1" data-bs-toggle="tooltip" title="管理员"></i>' : ''}
                        </div>
                    </div>
                </td>
                <td>${user.email}</td>
                <td>
                    <span class="badge ${user.role === 'admin' ? 'bg-warning' : 'bg-info'}">
                        ${user.role === 'admin' ? '管理员' : '普通用户'}
                    </span>
                </td>
                <td>
                    <span class="badge ${user.is_active ? 'bg-success' : 'bg-secondary'}">
                        <i class="fas fa-${user.is_active ? 'check' : 'times'} me-1"></i>
                        ${user.is_active ? '活跃' : '禁用'}
                    </span>
                </td>
                <td>${this.formatDateTime(user.created_at)}</td>
                <td>
                    ${user.last_login ? 
                        `<span data-bs-toggle="tooltip" title="${this.formatDateTime(user.last_login)}">
                            ${this.formatRelativeTime(user.last_login)}
                         </span>` : 
                        '<span class="text-muted">从未登录</span>'
                    }
                </td>
                <td>
                    <span class="badge bg-light text-dark">${user.detection_count || 0}</span>
                </td>
                <td>
                    <div class="btn-group btn-group-sm">
                        <button class="btn btn-outline-primary view-user" 
                                data-user-id="${user.id}"
                                data-bs-toggle="tooltip" title="查看详情">
                            <i class="fas fa-eye"></i>
                        </button>
                        <button class="btn btn-outline-success edit-user" 
                                data-user-id="${user.id}"
                                data-bs-toggle="tooltip" title="编辑用户">
                            <i class="fas fa-edit"></i>
                        </button>
                        ${user.role !== 'admin' ? `
                            <button class="btn btn-outline-warning toggle-user" 
                                    data-user-id="${user.id}"
                                    data-bs-toggle="tooltip" title="${user.is_active ? '禁用' : '激活'}">
                                <i class="fas fa-${user.is_active ? 'ban' : 'check'}"></i>
                            </button>
                            <button class="btn btn-outline-danger delete-user" 
                                    data-user-id="${user.id}"
                                    data-bs-toggle="tooltip" title="删除用户">
                                <i class="fas fa-trash"></i>
                            </button>
                        ` : ''}
                    </div>
                </td>
            </tr>
        `).join('');

        // 重新初始化工具提示
        window.XXEDetection.ui.initializeTooltips();

        // 添加用户操作事件
        this.attachUserActions();
    }

    attachUserActions() {
        // 查看用户详情
        document.querySelectorAll('.view-user').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const userId = e.target.closest('.view-user').dataset.userId;
                this.showUserDetail(userId);
            });
        });

        // 编辑用户
        document.querySelectorAll('.edit-user').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const userId = e.target.closest('.edit-user').dataset.userId;
                this.editUser(userId);
            });
        });

        // 激活/禁用用户
        document.querySelectorAll('.toggle-user').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const userId = e.target.closest('.toggle-user').dataset.userId;
                this.toggleUserStatus(userId);
            });
        });

        // 删除用户
        document.querySelectorAll('.delete-user').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const userId = e.target.closest('.delete-user').dataset.userId;
                this.deleteUser(userId);
            });
        });

        // 用户选择
        document.querySelectorAll('.user-checkbox').forEach(checkbox => {
            checkbox.addEventListener('change', (e) => {
                this.toggleUserSelection(e.target.value, e.target.checked);
            });
        });
    }

    toggleSelectAll(checked) {
        const checkboxes = document.querySelectorAll('.user-checkbox');
        checkboxes.forEach(checkbox => {
            checkbox.checked = checked;
            this.toggleUserSelection(checkbox.value, checked);
        });
    }

    toggleUserSelection(userId, selected) {
        if (selected) {
            this.selectedUsers.add(userId);
        } else {
            this.selectedUsers.delete(userId);
        }
        this.updateBulkActions();
    }

    updateBulkActions() {
        const bulkActions = document.getElementById('bulk-actions');
        const selectedCount = document.getElementById('selected-count');

        if (this.selectedUsers.size > 0) {
            bulkActions.style.display = 'block';
            selectedCount.textContent = `已选择 ${this.selectedUsers.size} 个用户`;
        } else {
            bulkActions.style.display = 'none';
        }
    }

    showUserModal(user = null) {
        const modal = new bootstrap.Modal(document.getElementById('userModal'));
        const form = document.getElementById('user-form');
        const title = document.getElementById('userModalTitle');
        const passwordHelp = document.getElementById('password-help');

        // 重置表单
        form.reset();

        if (user) {
            // 编辑模式
            title.textContent = '编辑用户';
            document.getElementById('user_id').value = user.id;
            document.getElementById('username').value = user.username;
            document.getElementById('email').value = user.email;
            document.getElementById('role').value = user.role;
            document.getElementById('is_active').checked = user.is_active;

            passwordHelp.textContent = '留空则不修改密码';
            document.getElementById('password').required = false;
        } else {
            // 添加模式
            title.textContent = '添加用户';
            document.getElementById('user_id').value = '';
            passwordHelp.textContent = '密码必须包含至少8个字符';
            document.getElementById('password').required = true;
        }

        modal.show();
    }

    async saveUser() {
        const form = document.getElementById('user-form');
        const formData = new FormData(form);
        const userData = Object.fromEntries(formData.entries());
        userData.is_active = formData.has('is_active');

        // 验证表单
        if (!this.validateUserForm(userData)) {
            return;
        }

        try {
            const url = userData.user_id ? `/api/users/${userData.user_id}` : '/api/users';
            const method = userData.user_id ? 'PUT' : 'POST';

            const response = await fetch(url, {
                method: method,
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(userData)
            });

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.error || '保存用户失败');
            }

            window.XXEDetection.ui.showAlert(
                userData.user_id ? '用户更新成功' : '用户添加成功',
                'success'
            );

            // 关闭模态框并刷新数据
            bootstrap.Modal.getInstance(document.getElementById('userModal')).hide();
            this.loadUsers(this.currentPage);
            this.loadUserStats();

        } catch (error) {
            console.error('Failed to save user:', error);
            window.XXEDetection.ui.showAlert('保存用户失败: ' + error.message, 'danger');
        }
    }

    validateUserForm(data) {
        // 用户名验证
        if (!data.username || data.username.length < 3 || data.username.length > 20) {
            window.XXEDetection.ui.showAlert('用户名必须为3-20个字符', 'warning');
            return false;
        }

        // 邮箱验证
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(data.email)) {
            window.XXEDetection.ui.showAlert('请输入有效的邮箱地址', 'warning');
            return false;
        }

        // 密码验证（仅对新用户或修改密码时）
        if (!data.user_id || data.password) {
            if (!data.password || data.password.length < 8) {
                window.XXEDetection.ui.showAlert('密码必须至少8个字符', 'warning');
                return false;
            }

            if (data.password !== data.confirm_password) {
                window.XXEDetection.ui.showAlert('密码确认不匹配', 'warning');
                return false;
            }
        }

        return true;
    }

    validatePasswordConfirmation() {
        const password = document.getElementById('password').value;
        const confirmPassword = document.getElementById('confirm_password').value;
        const confirmField = document.getElementById('confirm_password');

        if (confirmPassword && password !== confirmPassword) {
            confirmField.classList.add('is-invalid');
        } else {
            confirmField.classList.remove('is-invalid');
        }
    }

    async showUserDetail(userId) {
        try {
            const response = await fetch(`/api/users/${userId}`);
            if (!response.ok) throw new Error('加载用户详情失败');

            const user = await response.json();
            this.renderUserDetail(user);

            const modal = new bootstrap.Modal(document.getElementById('userDetailModal'));
            modal.show();

        } catch (error) {
            console.error('Failed to load user detail:', error);
            window.XXEDetection.ui.showAlert('加载用户详情失败', 'danger');
        }
    }

    renderUserDetail(user) {
        const container = document.getElementById('user-detail-content');

        container.innerHTML = `
            <div class="row">
                <div class="col-md-4 text-center">
                    <div class="avatar-lg bg-primary rounded-circle d-flex align-items-center justify-content-center mx-auto mb-3"
                         style="width: 80px; height: 80px;">
                        <span class="text-white fw-bold fs-3">${user.username.charAt(0).toUpperCase()}</span>
                    </div>
                    <h4>${user.username}</h4>
                    <p class="text-muted">${user.email}</p>
                    <div class="mb-3">
                        <span class="badge ${user.role === 'admin' ? 'bg-warning' : 'bg-info'} fs-6">
                            ${user.role === 'admin' ? '管理员' : '普通用户'}
                        </span>
                        <span class="badge ${user.is_active ? 'bg-success' : 'bg-secondary'} fs-6 ms-1">
                            ${user.is_active ? '活跃' : '禁用'}
                        </span>
                    </div>
                </div>
                <div class="col-md-8">
                    <h6>用户信息</h6>
                    <table class="table table-sm">
                        <tr>
                            <td><strong>用户ID:</strong></td>
                            <td>${user.id}</td>
                        </tr>
                        <tr>
                            <td><strong>注册时间:</strong></td>
                            <td>${this.formatDateTime(user.created_at)}</td>
                        </tr>
                        <tr>
                            <td><strong>最后登录:</strong></td>
                            <td>${user.last_login ? this.formatDateTime(user.last_login) : '从未登录'}</td>
                        </tr>
                        <tr>
                            <td><strong>登录次数:</strong></td>
                            <td>${user.login_count || 0}</td>
                        </tr>
                        <tr>
                            <td><strong>检测次数:</strong></td>
                            <td>${user.detection_count || 0}</td>
                        </tr>
                    </table>

                    <h6 class="mt-4">最近活动</h6>
                    ${user.recent_activity && user.recent_activity.length > 0 ? `
                        <div class="list-group">
                            ${user.recent_activity.map(activity => `
                                <div class="list-group-item">
                                    <div class="d-flex w-100 justify-content-between">
                                        <small>${activity.action}</small>
                                        <small class="text-muted">${this.formatRelativeTime(activity.timestamp)}</small>
                                    </div>
                                </div>
                            `).join('')}
                        </div>
                    ` : '<p class="text-muted">暂无活动记录</p>'}
                </div>
            </div>
        `;
    }

    async editUser(userId) {
        try {
            const response = await fetch(`/api/users/${userId}`);
            if (!response.ok) throw new Error('加载用户数据失败');

            const user = await response.json();
            this.showUserModal(user);

        } catch (error) {
            console.error('Failed to load user for editing:', error);
            window.XXEDetection.ui.showAlert('加载用户数据失败', 'danger');
        }
    }

    async toggleUserStatus(userId) {
        const user = this.users.find(u => u.id == userId);
        if (!user) return;

        const action = user.is_active ? '禁用' : '激活';
        if (!confirm(`确定要${action}用户 "${user.username}" 吗？`)) {
            return;
        }

        try {
            const response = await fetch(`/api/users/${userId}/toggle`, {
                method: 'POST'
            });

            if (!response.ok) throw new Error(`${action}用户失败`);

            window.XXEDetection.ui.showAlert(`用户${action}成功`, 'success');
            this.loadUsers(this.currentPage);
            this.loadUserStats();

        } catch (error) {
            console.error('Failed to toggle user status:', error);
            window.XXEDetection.ui.showAlert(`${action}用户失败: ` + error.message, 'danger');
        }
    }

    async deleteUser(userId) {
        const user = this.users.find(u => u.id == userId);
        if (!user) return;

        if (!confirm(`确定要删除用户 "${user.username}" 吗？此操作不可恢复。`)) {
            return;
        }

        try {
            const response = await fetch(`/api/users/${userId}`, {
                method: 'DELETE'
            });

            if (!response.ok) throw new Error('删除用户失败');

            window.XXEDetection.ui.showAlert('用户删除成功', 'success');
            this.loadUsers(this.currentPage);
            this.loadUserStats();

        } catch (error) {
            console.error('Failed to delete user:', error);
            window.XXEDetection.ui.showAlert('删除用户失败: ' + error.message, 'danger');
        }
    }

    async bulkActivate() {
        if (this.selectedUsers.size === 0) return;

        if (!confirm(`确定要激活选中的 ${this.selectedUsers.size} 个用户吗？`)) {
            return;
        }

        await this.bulkAction('activate', Array.from(this.selectedUsers));
    }

    async bulkDeactivate() {
        if (this.selectedUsers.size === 0) return;

        if (!confirm(`确定要禁用选中的 ${this.selectedUsers.size} 个用户吗？`)) {
            return;
        }

        await this.bulkAction('deactivate', Array.from(this.selectedUsers));
    }

    async bulkDelete() {
        if (this.selectedUsers.size === 0) return;

        if (!confirm(`确定要删除选中的 ${this.selectedUsers.size} 个用户吗？此操作不可恢复。`)) {
            return;
        }

        await this.bulkAction('delete', Array.from(this.selectedUsers));
    }

    async bulkAction(action, userIds) {
        try {
            const response = await fetch('/api/users/bulk-action', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    action: action,
                    user_ids: userIds
                })
            });

            if (!response.ok) throw new Error('批量操作失败');

            const result = await response.json();
            window.XXEDetection.ui.showAlert(
                `成功${this.getActionName(action)} ${result.processed} 个用户`,
                'success'
            );

            this.selectedUsers.clear();
            this.loadUsers(this.currentPage);
            this.loadUserStats();

        } catch (error) {
            console.error('Bulk action failed:', error);
            window.XXEDetection.ui.showAlert('批量操作失败: ' + error.message, 'danger');
        }
    }

    getActionName(action) {
        const actions = {
            'activate': '激活',
            'deactivate': '禁用',
            'delete': '删除'
        };
        return actions[action] || '操作';
    }

    async exportUsers() {
        try {
            const response = await fetch('/api/users/export');
            if (!response.ok) throw new Error('导出用户数据失败');

            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `users_export_${new Date().getTime()}.csv`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            window.URL.revokeObjectURL(url);

            window.XXEDetection.ui.showAlert('用户数据导出成功', 'success');

        } catch (error) {
            console.error('Failed to export users:', error);
            window.XXEDetection.ui.showAlert('导出用户数据失败', 'danger');
        }
    }

    updatePagination() {
        // 实现分页逻辑（类似历史记录的分页）
    }

    // 工具方法
    formatDateTime(dateString) {
        return window.XXEDetection.utils.formatDateTime(dateString);
    }

    formatRelativeTime(dateString) {
        const date = new Date(dateString);
        const now = new Date();
        const diffMs = now - date;
        const diffMins = Math.floor(diffMs / 60000);
        const diffHours = Math.floor(diffMs / 3600000);
        const diffDays = Math.floor(diffMs / 86400000);

        if (diffMins < 1) return '刚刚';
        if (diffMins < 60) return `${diffMins}分钟前`;
        if (diffHours < 24) return `${diffHours}小时前`;
        if (diffDays < 7) return `${diffDays}天前`;

        return date.toLocaleDateString('zh-CN');
    }
}

// 初始化用户管理器
document.addEventListener('DOMContentLoaded', function() {
    window.userManager = new UserManagement();
});