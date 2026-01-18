// State Management
const state = {
    user: JSON.parse(localStorage.getItem('lifelogger_user')) || null,
    currentPage: 'home',
    selectedFood: null,
    selectedWater: null,
    selectedRating: 5,
    pressTimer: null,
    pooStartTime: parseInt(localStorage.getItem('lifelogger_poo_start')) || null,
    pooDurationText: '00:00',
    timerInterval: null,
    pooSelectedColor: localStorage.getItem('lifelogger_poo_color') || null,
    pooSelectedStatus: localStorage.getItem('lifelogger_poo_status') || null,
    historyFilter: 'all',
    historyDate: new Date().toLocaleDateString('sv-SE'),
    customFoods: JSON.parse(localStorage.getItem('lifelogger_foods_v5')) || [
        { name: '米饭', emoji: '🍚' },
        { name: '面条', emoji: '🍜' },
        { name: '饺子', emoji: '🥟' },
        { name: '火锅', emoji: '🥘' },
        { name: '披萨', emoji: '🍕' },
        { name: '寿司', emoji: '🍣' },
        { name: '汉堡', emoji: '🍔' },
        { name: '面包', emoji: '🍞' }
    ],
    customWater: JSON.parse(localStorage.getItem('lifelogger_water_v5')) || [
        { amount: 200, emoji: '🥛' },
        { amount: 300, emoji: '🥤' },
        { amount: 500, emoji: '🍶' }
    ],
    history: {
        events: []
    },
    isSleeping: localStorage.getItem('lifelogger_sleeping') === 'true',
    sleepStartTime: parseInt(localStorage.getItem('lifelogger_sleep_start')) || null,
    apiBase: '/api'
};

// Utilities
const saveData = () => {
    localStorage.setItem('lifelogger_foods_v5', JSON.stringify(state.customFoods));
    localStorage.setItem('lifelogger_water_v5', JSON.stringify(state.customWater));
    localStorage.setItem('lifelogger_sleeping', state.isSleeping);
    if (state.pooStartTime) {
        localStorage.setItem('lifelogger_poo_start', state.pooStartTime);
        localStorage.setItem('lifelogger_poo_color', state.pooSelectedColor);
        localStorage.setItem('lifelogger_poo_status', state.pooSelectedStatus);
    } else {
        localStorage.removeItem('lifelogger_poo_start');
        localStorage.removeItem('lifelogger_poo_color');
        localStorage.removeItem('lifelogger_poo_status');
    }
    if (state.sleepStartTime) {
        localStorage.setItem('lifelogger_sleep_start', state.sleepStartTime);
    } else {
        localStorage.removeItem('lifelogger_sleep_start');
    }
};

const getTodayISO = () => new Date().toLocaleDateString('sv-SE');

const formatDuration = (ms) => {
    if (ms < 0) ms = 0;
    const totalSeconds = Math.floor(ms / 1000);
    const h = Math.floor(totalSeconds / 3600);
    const m = Math.floor((totalSeconds % 3600) / 60);
    const s = totalSeconds % 60;

    if (h > 0) {
        return `${h}时${m.toString().padStart(2, '0')}分`;
    }
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
};

const startPooTimer = () => {
    if (state.timerInterval) clearInterval(state.timerInterval);
    state.timerInterval = setInterval(() => {
        const now = new Date().getTime();
        state.pooDurationText = formatDuration(now - state.pooStartTime);
        const display = document.getElementById('poo-timer-display');
        if (display) display.innerText = state.pooDurationText;
    }, 1000);
};

// API Calls
const fetchHistory = async () => {
    if (!state.user) return;
    try {
        const resp = await fetch(`${state.apiBase}/logs?user_id=${state.user.id}&isoDate=${state.historyDate}`);
        if (resp.ok) {
            const data = await resp.json();
            state.history.events = data;
            if (state.currentPage === 'history' || state.currentPage === 'home') renderPage();
        }
    } catch (err) {
        console.error('Fetch history error:', err);
    }
};

const logEvent = async (type, details) => {
    const now = new Date();
    const event = {
        user_id: state.user ? state.user.id : null,
        type,
        timestamp: now.getTime(),
        isoDate: getTodayISO(),
        details: details
    };

    if (state.user) {
        try {
            await fetch(`${state.apiBase}/logs`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(event)
            });
            fetchHistory(); // Refresh
        } catch (err) {
            console.error('Log event error:', err);
        }
    } else {
        // Fallback or alert
        alert('请先登录再记录');
    }
};

const renderPage = () => {
    const content = document.getElementById('content');
    const title = document.getElementById('page-title');
    const authOverlay = document.getElementById('auth-overlay');
    const userInfo = document.getElementById('user-info');
    const usernameDisplay = document.getElementById('username-display');

    // Auth visibility
    if (!state.user) {
        authOverlay.style.display = 'flex';
        userInfo.style.display = 'none';
    } else {
        authOverlay.style.display = 'none';
        userInfo.style.display = 'flex';
        usernameDisplay.innerText = state.user.username;
    }

    // Clear interval if not on toilet page and not timing
    if (state.currentPage !== 'toilet' && !state.pooStartTime) {
        clearInterval(state.timerInterval);
    }

    document.body.classList.toggle('night-mode', state.isSleeping);

    document.querySelectorAll('.nav-item').forEach(item => {
        item.classList.toggle('active', item.dataset.page === state.currentPage);
    });

    switch (state.currentPage) {
        case 'home':
            title.innerText = '饮食与饮水';
            content.innerHTML = renderHomePage();
            break;
        case 'toilet':
            title.innerText = '排泄记录';
            content.innerHTML = renderToiletPage();
            break;
        case 'sleep':
            title.innerText = '睡眠状态';
            content.innerHTML = renderSleepPage();
            break;
        case 'history':
            title.innerText = '记录回顾';
            content.innerHTML = renderHistoryPage();
            break;
    }
};

// Home Page
const renderHomePage = () => {
    const todayISO = getTodayISO();
    const waterToday = state.history.events.filter(e => e.type === 'water' && e.isoDate === todayISO);
    const totalWater = waterToday.reduce((sum, e) => sum + (e.amount || 0), 0);

    return `
        <div class="card">
            <h3 class="section-title">🥘 记录用餐</h3>
            <div class="food-grid">
                ${state.customFoods.map(f => `
                    <div class="food-item click-food ${state.selectedFood === f.name ? 'active' : ''}" data-name="${f.name}">
                        <div class="emoji">${f.emoji}</div>
                        <span>${f.name}</span>
                    </div>
                `).join('')}
                <div class="food-item" id="add-custom-food">
                    <div class="emoji">➕</div>
                    <span>添加食物</span>
                </div>
            </div>
            <div class="star-rating">
                ${[1, 2, 3, 4, 5].map(n => `
                    <i class="fas fa-star starmark ${n <= state.selectedRating ? 'active' : ''}" data-val="${n}"></i>
                `).join('')}
            </div>
            <button class="btn btn-primary" id="save-meal-btn">保存本次用餐</button>
        </div>

        <div class="card">
            <h3 class="section-title">💧 饮水统计: ${totalWater}ml</h3>
            <div class="food-grid">
                ${state.customWater.map(w => `
                    <div class="food-item click-water ${state.selectedWater === w.amount ? 'active' : ''}" data-amount="${w.amount}">
                        <div class="emoji">${w.emoji}</div>
                        <span>${w.amount}ml</span>
                    </div>
                `).join('')}
                <div class="food-item" id="add-custom-water">
                    <div class="emoji">➕</div>
                    <span>添加容量</span>
                </div>
            </div>
            <button class="btn btn-primary" id="save-water-btn" style="margin-top:10px;">记录饮水</button>
        </div>
    `;
};

// Toilet Page
const renderToiletPage = () => {
    const isPooValid = state.pooSelectedColor && state.pooSelectedStatus;

    return `
        <div class="card">
            <h3 class="section-title">🌊 小便记录 (长按波动)</h3>
            <div class="pee-circle-container">
                <div class="pee-circle" id="pee-btn">
                    <i class="fas fa-droplet" style="position:relative; z-index:5;"></i>
                    <div class="ripple-wave"></div>
                    <div class="ripple-wave" style="animation-delay: 0.5s"></div>
                </div>
            </div>
        </div>

        <div class="card">
            <h3 class="section-title">💩 大便记录</h3>
            ${state.pooStartTime ? `
            <div class="timer-display">
                <div class="timer-count" id="poo-timer-display">${state.pooDurationText}</div>
                <p style="color:var(--text-secondary); font-size:0.8rem;">正在计时</p>
            </div>
            ` : ''}
            
            <div class="input-group">
                <label class="input-label">颜色</label>
                <div style="display:flex; gap: 8px; flex-wrap: wrap;" id="poo-color-btns">
                    ${[
            { label: '棕', val: '棕色' },
            { label: '黄', val: '黄色' },
            { label: '绿', val: '深绿' },
            { label: '黑', val: '黑色' },
            { label: '白', val: '白色' }
        ].map(c => `
                        <button class="status-chip ${state.pooSelectedColor === c.val ? 'active' : ''}" data-color="${c.val}">${c.label}</button>
                    `).join('')}
                </div>
            </div>

            <div class="input-group">
                <label class="input-label">状态</label>
                <div style="display:flex; gap: 8px;" id="poo-status-btns">
                    ${['正常', '便秘', '腹泻'].map(s => `
                        <button class="status-chip ${state.pooSelectedStatus === s ? 'active' : ''}" data-status="${s}">${s}</button>
                    `).join('')}
                </div>
            </div>

            <div class="toilet-actions" style="margin-top: 20px;">
                ${!state.pooStartTime ?
            `<button class="btn btn-primary" id="poo-start">开始计时</button>` :
            `<button class="btn btn-danger" id="poo-end" ${!isPooValid ? 'disabled' : ''}>
                        结束并保存 ${!isPooValid ? '(请确认状态)' : ''}
                    </button>`
        }
            </div>
        </div>
    `;
};

// Sleep Page
const renderSleepPage = () => {
    return `
        <div class="card" style="text-align:center; padding: 50px 20px; min-height: 350px; display: flex; flex-direction: column; justify-content: center;">
            <div style="font-size: 6rem; margin-bottom: 20px;">
                <i class="fas ${state.isSleeping ? 'fa-moon' : 'fa-sun'}" style="color: ${state.isSleeping ? '#f1c40f' : '#f39c12'}"></i>
            </div>
            <h2 style="margin-bottom: 30px;">${state.isSleeping ? '休息中...' : '清醒状态'}</h2>
            <button class="btn" id="sleep-toggle" style="background: ${state.isSleeping ? '#34495e' : 'var(--primary-color)'}; color: white; height:60px; font-size:1.2rem; border-radius: 30px;">
                ${state.isSleeping ? '起床' : '准备入睡'}
            </button>
        </div>
    `;
};

// History Page
const renderHistoryPage = () => {
    let events = [...state.history.events];

    if (state.historyFilter !== 'all') {
        events = events.filter(e => e.type === state.historyFilter);
    }

    events.sort((a, b) => b.timestamp - a.timestamp);

    const typeFilters = [
        { id: 'all', label: '全部' },
        { id: 'meal', label: '饮食' },
        { id: 'water', label: '饮水' },
        { id: 'pee', label: '小便' },
        { id: 'poo', label: '大便' },
        { id: 'sleep', label: '睡眠' }
    ];

    const getIcon = (e) => {
        if (e.type === 'meal') {
            const food = state.customFoods.find(f => f.name === e.name);
            return food ? food.emoji : '🥘';
        }
        if (e.type === 'water') return '💧';
        if (e.type === 'pee') return '🌊';
        if (e.type === 'poo') return '💩';
        if (e.type === 'sleep') return '🌙';
        return '📍';
    };

    return `
        <div class="date-picker-container">
            <input type="date" id="history-date-picker" value="${state.historyDate}">
        </div>
        <div class="history-filters">
            <div class="filter-row">
                <div class="filter-chip ${state.historyFilter === 'all' ? 'active' : ''}" data-filter="all">全部</div>
            </div>
            <div class="filter-row">
                <div class="filter-chip ${state.historyFilter === 'meal' ? 'active' : ''}" data-filter="meal">饮食</div>
                <div class="filter-chip ${state.historyFilter === 'water' ? 'active' : ''}" data-filter="water">饮水</div>
            </div>
            <div class="filter-row">
                <div class="filter-chip ${state.historyFilter === 'poo' ? 'active' : ''}" data-filter="poo">大便</div>
                <div class="filter-chip ${state.historyFilter === 'pee' ? 'active' : ''}" data-filter="pee">小便</div>
            </div>
            <div class="filter-row">
                <div class="filter-chip ${state.historyFilter === 'sleep' ? 'active' : ''}" data-filter="sleep">睡眠</div>
            </div>
        </div>
        <div class="history-timeline">
            ${events.length ? events.map(e => `
                <div class="timeline-item">
                    <div class="timeline-dot"></div>
                    <div class="timeline-content">
                        <span class="timeline-time">${new Date(e.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                        <div style="display:flex; align-items:center; justify-content: space-between;">
                            <div style="display:flex; align-items:center; gap:8px;">
                                <span style="font-size: 1.2rem;">${getIcon(e)}</span>
                                <strong style="font-size:0.9rem">${e.name || e.type.toUpperCase()}</strong>
                            </div>
                            <div style="text-align: right;">
                                <div style="color:var(--text-secondary); font-size:0.75rem">
                                    ${e.amount ? `${e.amount}ml` : ''}
                                    ${e.duration && e.duration >= 1000 ? `时长: ${formatDuration(e.duration)}` : ''}
                                    ${e.color ? `<span style="background:#eee; padding:2px 6px; border-radius:4px; margin-left:4px;">${e.color}</span>` : ''}
                                    ${e.status ? `<span style="background:#f1f2f6; padding:2px 6px; border-radius:4px; margin-left:4px;">${e.status}</span>` : ''}
                                </div>
                                ${e.rating ? `<div class="rating" style="font-size:0.7rem">${'★'.repeat(e.rating)}</div>` : ''}
                            </div>
                        </div>
                    </div>
                </div>
            `).join('') : '<p style="text-align:center; color:#999; padding: 20px;">无对应记录</p>'}
        </div>
    `;
};

// Interaction Logic
document.addEventListener('click', async (e) => {
    const navItem = e.target.closest('.nav-item');
    if (navItem) {
        state.currentPage = navItem.dataset.page;
        if (state.currentPage === 'history') {
            fetchHistory();
        } else if (state.currentPage === 'home') {
            const today = getTodayISO();
            if (state.historyDate !== today) {
                state.historyDate = today;
                fetchHistory();
            }
        }
        renderPage();
        return;
    }

    // Auth Actions
    if (e.target.id === 'auth-submit-btn') {
        const username = document.getElementById('auth-username').value;
        const password = document.getElementById('auth-password').value;
        const isRegister = document.getElementById('auth-title').innerText === '注册';
        const endpoint = isRegister ? 'register' : 'login';
        const errorEl = document.getElementById('auth-error');

        try {
            const resp = await fetch(`${state.apiBase}/${endpoint}`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, password })
            });
            const data = await resp.json();
            if (resp.ok) {
                if (isRegister) {
                    alert('注册成功，请登录');
                    document.getElementById('auth-title').innerText = '登录';
                    document.getElementById('auth-submit-btn').innerText = '登录';
                    document.querySelector('.auth-toggle').innerHTML = '没有账号？<span id="toggle-auth-mode">立即注册</span>';
                } else {
                    state.user = data;
                    localStorage.setItem('lifelogger_user', JSON.stringify(data));
                    fetchHistory();
                    renderPage();
                }
            } else {
                errorEl.innerText = data.error || '操作失败';
                errorEl.style.display = 'block';
            }
        } catch (err) {
            errorEl.innerText = '无法连接到服务器';
            errorEl.style.display = 'block';
        }
    }

    if (e.target.id === 'toggle-auth-mode') {
        const title = document.getElementById('auth-title');
        const submitBtn = document.getElementById('auth-submit-btn');
        const toggleSpan = document.getElementById('toggle-auth-mode');
        const textPre = e.target.parentElement;

        if (title.innerText === '登录') {
            title.innerText = '注册';
            submitBtn.innerText = '注册';
            textPre.innerHTML = '已有账号？<span id="toggle-auth-mode">立即登录</span>';
        } else {
            title.innerText = '登录';
            submitBtn.innerText = '登录';
            textPre.innerHTML = '没有账号？<span id="toggle-auth-mode">立即注册</span>';
        }
    }

    if (e.target.id === 'logout-btn') {
        state.user = null;
        localStorage.removeItem('lifelogger_user');
        state.history.events = [];
        renderPage();
    }

    // Home Actions
    const foodItem = e.target.closest('.click-food');
    if (foodItem) {
        state.selectedFood = foodItem.dataset.name;
        renderPage();
        return;
    }

    const waterItem = e.target.closest('.click-water');
    if (waterItem) {
        state.selectedWater = parseInt(waterItem.dataset.amount);
        renderPage();
        return;
    }

    const addFoodBtn = e.target.closest('#add-custom-food');
    if (addFoodBtn) {
        const name = prompt('输入新食物名称:');
        if (name) {
            state.customFoods.push({ name, emoji: '🍲' });
            saveData();
            renderPage();
        }
    }

    const addWaterBtn = e.target.closest('#add-custom-water');
    if (addWaterBtn) {
        const amount = prompt('输入新的饮水量(ml):');
        if (amount && !isNaN(amount)) {
            state.customWater.push({ amount: parseInt(amount), emoji: '🥤' });
            saveData();
            renderPage();
        }
    }

    if (e.target.classList.contains('starmark')) {
        state.selectedRating = parseInt(e.target.dataset.val);
        renderPage();
    }

    if (e.target.id === 'save-meal-btn') {
        if (!state.selectedFood) return alert('先选个想吃的图标吧');
        logEvent('meal', { name: state.selectedFood, rating: state.selectedRating });
        alert('用餐已记录');
    }

    if (e.target.id === 'save-water-btn') {
        if (!state.selectedWater) return alert('请先选择饮水量');
        logEvent('water', { name: '饮水', amount: state.selectedWater });
        alert('饮水已记录');
        renderPage();
    }

    // Toilet
    const colorBtn = e.target.closest('[data-color]');
    if (colorBtn) {
        state.pooSelectedColor = colorBtn.dataset.color;
        renderPage();
    }
    const statusBtn = e.target.closest('[data-status]');
    if (statusBtn) {
        state.pooSelectedStatus = statusBtn.dataset.status;
        renderPage();
    }

    if (e.target.id === 'poo-start') {
        state.pooStartTime = new Date().getTime();
        state.pooSelectedColor = '黄色';
        state.pooSelectedStatus = '正常';
        state.pooDurationText = '00:00';
        saveData();
        startPooTimer();
        renderPage();
    }
    if (e.target.id === 'poo-end') {
        if (!state.pooSelectedColor || !state.pooSelectedStatus) return;
        const finalDuration = new Date().getTime() - state.pooStartTime;
        clearInterval(state.timerInterval);
        logEvent('poo', {
            name: '大便',
            duration: finalDuration,
            color: state.pooSelectedColor,
            status: state.pooSelectedStatus
        });
        state.pooStartTime = null;
        state.pooDurationText = '00:00';
        state.pooSelectedColor = null;
        state.pooSelectedStatus = null;
        saveData();
        renderPage();
    }

    // Sleep
    if (e.target.id === 'sleep-toggle') {
        state.isSleeping = !state.isSleeping;
        if (state.isSleeping) {
            state.sleepStartTime = new Date().getTime();
        } else {
            let duration = null;
            let startTimeStr = null;
            if (state.sleepStartTime) {
                duration = new Date().getTime() - state.sleepStartTime;
                startTimeStr = new Date(state.sleepStartTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                state.sleepStartTime = null;
            }
            logEvent('sleep', {
                name: '起床清醒',
                duration: duration,
                status: startTimeStr ? `入睡于 ${startTimeStr}` : null
            });
        }
        saveData();
        renderPage();
    }

    // History Filters
    if (e.target.dataset.filter) {
        state.historyFilter = e.target.dataset.filter;
        renderPage();
    }
});

document.addEventListener('change', (e) => {
    if (e.target.id === 'history-date-picker') {
        state.historyDate = e.target.value;
        fetchHistory();
        renderPage();
    }
});

// Long Press for Pee
const startPeePress = () => {
    const btn = document.getElementById('pee-btn');
    if (btn) btn.classList.add('pressing');
    state.pressTimer = setTimeout(() => {
        logEvent('pee', { name: '小便' });
        alert('小便记录成功');
        resetPeePress();
    }, 3000);
};

const resetPeePress = () => {
    clearTimeout(state.pressTimer);
    const btn = document.getElementById('pee-btn');
    if (btn) btn.classList.remove('pressing');
};

document.addEventListener('mousedown', (e) => {
    if (e.target.closest('#pee-btn')) startPeePress();
});
document.addEventListener('mouseup', () => resetPeePress());
document.addEventListener('touchstart', (e) => {
    if (e.target.closest('#pee-btn')) {
        e.preventDefault();
        startPeePress();
    }
});
document.addEventListener('touchend', () => resetPeePress());

// Initial Load Logic
if (state.pooStartTime) {
    const now = new Date().getTime();
    state.pooDurationText = formatDuration(now - state.pooStartTime);
    startPooTimer();
}

if (state.user) {
    fetchHistory();
}

renderPage();
