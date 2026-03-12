// 数据存储
const STORAGE_KEY = 'sysu_alumni_bookings';

// 初始化
let bookings = JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
let currentFilter = 'all';

// DOM 元素
const form = document.getElementById('form');
const bookingList = document.getElementById('bookingList');
const emptyState = document.getElementById('emptyState');
const toast = document.getElementById('toast');
const needAssistantCheckbox = document.getElementById('needAssistant');
const assistantDetails = document.getElementById('assistantDetails');

// 初始化日期为今天
const dateInput = document.getElementById('date');
dateInput.min = new Date().toISOString().split('T')[0];
dateInput.value = dateInput.min;

// 导航栏滚动效果
window.addEventListener('scroll', () => {
    const navbar = document.querySelector('.navbar');
    if (window.scrollY > 50) {
        navbar.style.boxShadow = '0 2px 20px rgba(0, 0, 0, 0.08)';
    } else {
        navbar.style.boxShadow = 'none';
    }
});

// 商务助理复选框切换
needAssistantCheckbox.addEventListener('change', (e) => {
    assistantDetails.style.display = e.target.checked ? 'block' : 'none';
});

// 时间验证 - 确保结束时间晚于开始时间
const startTimeSelect = document.getElementById('startTime');
const endTimeSelect = document.getElementById('endTime');

startTimeSelect.addEventListener('change', validateTime);
endTimeSelect.addEventListener('change', validateTime);

function validateTime() {
    const start = startTimeSelect.value;
    const end = endTimeSelect.value;

    if (start && end) {
        if (start >= end) {
            showToast('结束时间必须晚于开始时间', 'error');
            endTimeSelect.value = '';
        }
    }
}

// 表单提交
form.addEventListener('submit', (e) => {
    e.preventDefault();

    const formData = new FormData(form);
    const services = [];
    document.querySelectorAll('input[name="services"]:checked').forEach(cb => {
        services.push(cb.value);
    });

    const newBooking = {
        id: Date.now(),
        name: formData.get('name'),
        phone: formData.get('phone'),
        email: formData.get('email') || '',
        identity: formData.get('identity'),
        room: formData.get('room'),
        date: formData.get('date'),
        startTime: formData.get('startTime'),
        endTime: formData.get('endTime'),
        participants: parseInt(formData.get('participants')),
        needAssistant: formData.get('needAssistant') === 'on',
        assistantDesc: formData.get('assistantDesc') || '',
        services: services,
        purpose: formData.get('purpose'),
        notes: formData.get('notes') || '',
        createdAt: new Date().toISOString()
    };

    // 检查时间冲突
    const hasConflict = checkTimeConflict(newBooking);
    if (hasConflict) {
        showToast('该时间段已被预约，请选择其他时间', 'error');
        return;
    }

    bookings.push(newBooking);
    saveBookings();
    renderBookings();
    updateStats();

    form.reset();
    assistantDetails.style.display = 'none';
    dateInput.value = new Date().toISOString().split('T')[0];

    showToast('预约提交成功！我们将尽快与您联系确认');

    // 滚动到记录区
    document.getElementById('records').scrollIntoView({ behavior: 'smooth' });
});

// 检查时间冲突
function checkTimeConflict(newBooking) {
    return bookings.some(b => {
        if (b.date !== newBooking.date) return false;
        if (b.room !== newBooking.room) return false;

        // 时间重叠判断
        const newStart = newBooking.startTime;
        const newEnd = newBooking.endTime;
        const existStart = b.startTime;
        const existEnd = b.endTime;

        return (newStart < existEnd && newEnd > existStart);
    });
}

// 保存到本地存储
function saveBookings() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(bookings));
}

// 渲染预约列表
function renderBookings() {
    const filtered = getFilteredBookings();

    if (filtered.length === 0) {
        bookingList.innerHTML = '';
        bookingList.style.display = 'none';
        emptyState.style.display = 'block';
        return;
    }

    bookingList.style.display = 'flex';
    emptyState.style.display = 'none';

    // 按日期和时间排序
    filtered.sort((a, b) => {
        const dateCompare = a.date.localeCompare(b.date);
        if (dateCompare !== 0) return dateCompare;
        return a.startTime.localeCompare(b.startTime);
    });

    bookingList.innerHTML = filtered.map(booking => {
        const status = getBookingStatus(booking);
        const statusClass = `status-${status.type}`;
        const cardClass = status.type;

        const servicesTags = booking.services.map(s => `<span class="tag">${s}</span>`).join('');
        const assistantTag = booking.needAssistant
            ? `<span class="tag assistant">商务助理</span>`
            : '';

        return `
            <div class="booking-card ${cardClass}" data-id="${booking.id}">
                <div class="booking-header">
                    <div class="booking-title">
                        <h4>${booking.room}</h4>
                        <span class="booking-status ${statusClass}">${status.label}</span>
                    </div>
                    <div class="booking-actions">
                        <button class="btn btn-danger" onclick="deleteBooking(${booking.id})">删除</button>
                    </div>
                </div>
                <div class="booking-details">
                    <div class="detail-item">
                        <div class="detail-icon"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg></div>
                        <div class="detail-text">
                            <span class="detail-label">预约人</span>
                            <span class="detail-value">${booking.name} · ${booking.identity}</span>
                        </div>
                    </div>
                    <div class="detail-item">
                        <div class="detail-icon"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg></div>
                        <div class="detail-text">
                            <span class="detail-label">联系电话</span>
                            <span class="detail-value">${booking.phone}</span>
                        </div>
                    </div>
                    <div class="detail-item">
                        <div class="detail-icon"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg></div>
                        <div class="detail-text">
                            <span class="detail-label">使用时间</span>
                            <span class="detail-value">${formatDate(booking.date)} ${booking.startTime}-${booking.endTime}</span>
                        </div>
                    </div>
                    <div class="detail-item">
                        <div class="detail-icon"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg></div>
                        <div class="detail-text">
                            <span class="detail-label">参与人数</span>
                            <span class="detail-value">${booking.participants}人</span>
                        </div>
                    </div>
                    <div class="detail-item">
                        <div class="detail-icon"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/></svg></div>
                        <div class="detail-text">
                            <span class="detail-label">使用目的</span>
                            <span class="detail-value">${booking.purpose}</span>
                        </div>
                    </div>
                    ${booking.notes ? `
                    <div class="detail-item">
                        <div class="detail-icon"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg></div>
                        <div class="detail-text">
                            <span class="detail-label">备注</span>
                            <span class="detail-value">${booking.notes}</span>
                        </div>
                    </div>
                    ` : ''}
                </div>
                <div class="booking-tags">
                    ${servicesTags}
                    ${assistantTag}
                </div>
            </div>
        `;
    }).join('');
}

// 获取预约状态
function getBookingStatus(booking) {
    const today = new Date().toISOString().split('T')[0];
    const now = new Date();
    const bookingDate = new Date(booking.date);
    const bookingEndTime = new Date(`${booking.date}T${booking.endTime}`);

    if (booking.date === today) {
        if (now > bookingEndTime) {
            return { type: 'past', label: '已结束' };
        }
        return { type: 'today', label: '今天' };
    }

    if (bookingDate < new Date(today)) {
        return { type: 'past', label: '已结束' };
    }

    return { type: 'upcoming', label: '待进行' };
}

// 获取过滤后的预约
function getFilteredBookings() {
    const today = new Date().toISOString().split('T')[0];

    switch (currentFilter) {
        case 'today':
            return bookings.filter(b => b.date === today);
        case 'upcoming':
            return bookings.filter(b => b.date >= today);
        case 'past':
            return bookings.filter(b => b.date < today);
        default:
            return bookings;
    }
}

// 格式化日期
function formatDate(dateStr) {
    const date = new Date(dateStr);
    const month = date.getMonth() + 1;
    const day = date.getDate();
    const weekDays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
    const weekDay = weekDays[date.getDay()];
    return `${month}月${day}日 ${weekDay}`;
}

// 删除预约
function deleteBooking(id) {
    if (!confirm('确定要删除这条预约记录吗？')) return;

    bookings = bookings.filter(b => b.id !== id);
    saveBookings();
    renderBookings();
    updateStats();
    showToast('预约已删除');
}

// 更新统计
function updateStats() {
    const today = new Date().toISOString().split('T')[0];

    const total = bookings.length;
    const todayCount = bookings.filter(b => b.date === today).length;
    const assistantCount = bookings.filter(b => b.needAssistant).length;
    const pendingCount = bookings.filter(b => b.date >= today).length;

    // 更新顶部统计卡片
    document.getElementById('totalBookings').textContent = total;
    document.getElementById('todayBookings').textContent = todayCount;
    document.getElementById('assistantBookings').textContent = assistantCount;
    document.getElementById('pendingBookings').textContent = pendingCount;

    // 更新英雄区统计
    document.getElementById('heroTotal').textContent = total + 128;
}

// 显示提示
function showToast(message, type = 'success') {
    const toastEl = document.getElementById('toast');
    const toastMessage = toastEl.querySelector('.toast-message');
    const toastIcon = toastEl.querySelector('.toast-icon');

    toastMessage.textContent = message;
    toastIcon.innerHTML = type === 'error'
        ? '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>'
        : '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>';

    toastEl.className = `toast ${type} show`;

    setTimeout(() => {
        toastEl.classList.remove('show');
    }, 3000);
}

// Tab 切换
document.querySelectorAll('.filter-tab').forEach(tab => {
    tab.addEventListener('click', () => {
        document.querySelectorAll('.filter-tab').forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        currentFilter = tab.dataset.filter;
        renderBookings();
    });
});

// 导航链接高亮
const sections = document.querySelectorAll('section[id]');
window.addEventListener('scroll', () => {
    let current = '';
    sections.forEach(section => {
        const sectionTop = section.offsetTop;
        if (scrollY >= sectionTop - 200) {
            current = section.getAttribute('id');
        }
    });

    document.querySelectorAll('.nav-links a').forEach(link => {
        link.classList.remove('active');
        if (link.getAttribute('href') === `#${current}`) {
            link.classList.add('active');
        }
    });
});

// 滚动到表单
function scrollToForm() {
    document.getElementById('booking').scrollIntoView({ behavior: 'smooth' });
}

// 滚动到场地区
function scrollToRooms() {
    document.getElementById('rooms').scrollIntoView({ behavior: 'smooth' });
}

// 生成一些示例数据（首次访问时）
function generateSampleData() {
    if (bookings.length > 0) return;

    const sampleData = [
        {
            id: Date.now() - 10000,
            name: '张明',
            phone: '13800138001',
            email: 'zhangming@sysu.edu.cn',
            identity: '本科校友',
            room: '多功能会议厅',
            date: new Date().toISOString().split('T')[0],
            startTime: '14:00',
            endTime: '16:00',
            participants: 25,
            needAssistant: true,
            assistantDesc: '需要投影仪调试',
            services: ['投影仪', '音响设备'],
            purpose: '校友聚会',
            notes: '庆祝毕业10周年',
            createdAt: new Date(Date.now() - 86400000).toISOString()
        },
        {
            id: Date.now() - 20000,
            name: '李华',
            phone: '13900139002',
            email: '',
            identity: '硕士校友',
            room: '贵宾接待室',
            date: new Date(Date.now() + 86400000).toISOString().split('T')[0],
            startTime: '10:00',
            endTime: '12:00',
            participants: 8,
            needAssistant: false,
            assistantDesc: '',
            services: ['茶歇服务'],
            purpose: '商务洽谈',
            notes: '',
            createdAt: new Date(Date.now() - 172800000).toISOString()
        },
        {
            id: Date.now() - 30000,
            name: '王芳',
            phone: '13700137003',
            email: 'wangfang@sysu.edu.cn',
            identity: '校友企业',
            room: '路演大厅',
            date: new Date(Date.now() + 172800000).toISOString().split('T')[0],
            startTime: '09:00',
            endTime: '12:00',
            participants: 80,
            needAssistant: true,
            assistantDesc: '需要同声传译设备',
            services: ['LED大屏', '同声传译', '录播系统'],
            purpose: '项目路演',
            notes: '融资路演，有投资嘉宾到场',
            createdAt: new Date(Date.now() - 259200000).toISOString()
        }
    ];

    bookings = sampleData;
    saveBookings();
}

// 初始化页面
generateSampleData();
renderBookings();
updateStats();
