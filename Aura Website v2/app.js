/* ═══════════════════════════════════════════════════
   AURA — APP.JS
   All interactive functionality
═══════════════════════════════════════════════════ */

/* ──────────── AURORA CANVAS ──────────── */
(function initAurora() {
  const canvas = document.getElementById('aurora-canvas');
  const ctx = canvas.getContext('2d');
  let W, H, t = 0;

  function resize() {
    W = canvas.width  = window.innerWidth;
    H = canvas.height = window.innerHeight;
  }
  window.addEventListener('resize', resize);
  resize();

  const layers = [
    { color1: [13, 89, 77],   color2: [7,  15, 28],  speed: 0.0004, amp: 0.28, phase: 0 },
    { color1: [24, 62, 120],  color2: [7,  15, 28],  speed: 0.0003, amp: 0.22, phase: 2 },
    { color1: [77, 217, 192], color2: [7,  15, 28],  speed: 0.0006, amp: 0.15, phase: 4 },
    { color1: [37, 99, 168],  color2: [7,  15, 28],  speed: 0.0005, amp: 0.18, phase: 1 },
  ];

  function lerp(a, b, t) { return a + (b - a) * t; }

  function drawLayer(layer, time) {
    const phase = time * layer.speed;
    const y1 = H * (0.2 + Math.sin(phase + layer.phase) * layer.amp);
    const y2 = H * (0.5 + Math.cos(phase * 1.3 + layer.phase + 1) * layer.amp * 0.8);

    const grad = ctx.createLinearGradient(0, y1 - H * 0.3, 0, y2 + H * 0.3);
    grad.addColorStop(0, `rgba(${layer.color1.join(',')}, 0)`);
    grad.addColorStop(0.3, `rgba(${layer.color1.join(',')}, 0.07)`);
    grad.addColorStop(0.5, `rgba(${layer.color1.join(',')}, 0.12)`);
    grad.addColorStop(0.7, `rgba(${layer.color1.join(',')}, 0.07)`);
    grad.addColorStop(1, `rgba(${layer.color1.join(',')}, 0)`);

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(W, 0);
    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    ctx.fill();
  }

  function animate(timestamp) {
    t = timestamp;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#070f1c';
    ctx.fillRect(0, 0, W, H);
    layers.forEach(l => drawLayer(l, t));
    requestAnimationFrame(animate);
  }
  requestAnimationFrame(animate);
})();


/* ──────────── AUTH ──────────── */
document.querySelectorAll('.auth-tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.auth-tab').forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    const which = tab.dataset.tab;
    document.getElementById('form-login').classList.toggle('hidden', which !== 'login');
    document.getElementById('form-signup').classList.toggle('hidden', which !== 'signup');
  });
});

function enterApp() {
  const authScreen = document.getElementById('screen-auth');
  const appScreen  = document.getElementById('screen-app');
  authScreen.style.opacity = '0';
  authScreen.style.transition = 'opacity 0.5s ease';
  setTimeout(() => {
    authScreen.classList.add('hidden');
    authScreen.classList.remove('active');
    appScreen.classList.remove('hidden');
    appScreen.style.opacity = '0';
    appScreen.style.transition = 'opacity 0.5s ease';
    setTimeout(() => { appScreen.style.opacity = '1'; }, 50);
    initGarden();
    drawFocusChart();
    drawDonutChart();
    initHeatmap();
  }, 500);
}

function logout() {
  const appScreen  = document.getElementById('screen-app');
  const authScreen = document.getElementById('screen-auth');
  appScreen.style.opacity = '0';
  appScreen.style.transition = 'opacity 0.4s ease';
  setTimeout(() => {
    appScreen.classList.add('hidden');
    authScreen.classList.remove('hidden');
    authScreen.classList.add('active');
    authScreen.style.opacity = '0';
    setTimeout(() => {
      authScreen.style.opacity = '1';
      authScreen.style.transition = 'opacity 0.4s ease';
    }, 50);
    resetTimer();
  }, 400);
}


/* ──────────── NAVIGATION ──────────── */
document.querySelectorAll('.nav-item[data-page]').forEach(item => {
  item.addEventListener('click', (e) => {
    e.preventDefault();
    navigateTo(item.dataset.page);
  });
});

function navigateTo(pageId) {
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  const navItem = document.querySelector(`.nav-item[data-page="${pageId}"]`);
  if (navItem) navItem.classList.add('active');

  document.querySelectorAll('.page').forEach(p => p.classList.add('hidden'));
  const page = document.getElementById('page-' + pageId);
  if (page) {
    page.classList.remove('hidden');
    page.style.animation = 'none';
    requestAnimationFrame(() => { page.style.animation = 'fadeUp 0.4s ease both'; });
  }

  if (pageId === 'analytics') {
    setTimeout(() => { drawFocusChart(); drawDonutChart(); }, 100);
  }
}


/* ──────────── TIMER ──────────── */
let timerInterval = null;
let timerRunning  = false;
let totalSeconds  = 25 * 60;
let remainSeconds = 25 * 60;
let sessionCount  = 0;

const CIRCUMFERENCE = 2 * Math.PI * 95; // 596.9

function updateTimerDisplay() {
  const m = Math.floor(remainSeconds / 60);
  const s = remainSeconds % 60;
  document.getElementById('timer-display').textContent =
    String(m).padStart(2,'0') + ':' + String(s).padStart(2,'0');

  const progress = remainSeconds / totalSeconds;
  const offset   = CIRCUMFERENCE * (1 - progress);
  const ring = document.getElementById('ring-progress');
  if (ring) ring.style.strokeDashoffset = offset;

  updatePlant(1 - progress);
}

function updatePlant(progress) {
  const stem   = document.getElementById('plant-stem');
  const leaves = document.getElementById('plant-leaves');
  const bloom  = document.getElementById('plant-bloom');
  if (!stem) return;

  const stemH = Math.round(progress * 36);
  stem.style.height = stemH + 'px';

  if (progress > 0.3 && leaves) {
    leaves.style.opacity = '1';
    if (!leaves.innerHTML) {
      leaves.innerHTML = '<div class="leaf"></div><div class="leaf right"></div>';
    }
  }

  if (progress > 0.85 && bloom) {
    bloom.classList.add('visible');
    bloom.textContent = '🌸';
  } else if (bloom) {
    bloom.classList.remove('visible');
  }
}

function toggleTimer() {
  if (timerRunning) {
    clearInterval(timerInterval);
    timerRunning = false;
    document.getElementById('icon-play').classList.remove('hidden');
    document.getElementById('icon-pause').classList.add('hidden');
  } else {
    timerRunning = true;
    document.getElementById('icon-play').classList.add('hidden');
    document.getElementById('icon-pause').classList.remove('hidden');
    timerInterval = setInterval(() => {
      if (remainSeconds <= 0) {
        clearInterval(timerInterval);
        timerRunning = false;
        sessionComplete();
        return;
      }
      remainSeconds--;
      updateTimerDisplay();
    }, 1000);
  }
}

function resetTimer() {
  clearInterval(timerInterval);
  timerRunning = false;
  remainSeconds = totalSeconds;
  updateTimerDisplay();
  document.getElementById('icon-play').classList.remove('hidden');
  document.getElementById('icon-pause').classList.add('hidden');
  const leaves = document.getElementById('plant-leaves');
  const bloom  = document.getElementById('plant-bloom');
  if (leaves) leaves.innerHTML = '';
  if (bloom) bloom.classList.remove('visible');
}

function skipTimer() {
  clearInterval(timerInterval);
  timerRunning = false;
  remainSeconds = 0;
  updateTimerDisplay();
  sessionComplete();
}

function sessionComplete() {
  sessionCount++;
  document.getElementById('icon-play').classList.remove('hidden');
  document.getElementById('icon-pause').classList.add('hidden');
  showToast();
  addPlantToGarden();
  setTimeout(() => { remainSeconds = totalSeconds; updateTimerDisplay(); }, 4000);
}

document.querySelectorAll('.mode-tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.mode-tab').forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    const mins = parseInt(tab.dataset.mode);
    totalSeconds  = mins * 60;
    remainSeconds = mins * 60;
    resetTimer();
    const labels = { 25: 'Focus Time', 50: 'Deep Work', 5: 'Short Break', 15: 'Long Break' };
    const labelEl = document.getElementById('timer-label');
    if (labelEl) labelEl.textContent = labels[mins] || 'Focus';
  });
});

// Inject SVG gradient defs into the ring SVG
window.addEventListener('DOMContentLoaded', () => {
  const ringEl = document.querySelector('.timer-ring');
  if (ringEl) {
    const defs = document.createElementNS('http://www.w3.org/2000/svg','defs');
    defs.innerHTML = `
      <linearGradient id="timerGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#4dd9c0"/>
        <stop offset="50%" stop-color="#3ab5a0"/>
        <stop offset="100%" stop-color="#4fa8ff"/>
      </linearGradient>`;
    ringEl.insertBefore(defs, ringEl.firstChild);
  }
  updateTimerDisplay();
});


/* ──────────── GARDEN ──────────── */
const plantEmojis = ['🌱','🌿','🍃','🌾','🌲','🎋','🌸','🌺','🌻','🌼'];

function initGarden() {
  const grid = document.getElementById('garden-grid');
  if (!grid) return;
  grid.innerHTML = '';
  const grown = [0,1,2,3,4,5,6,7,8,9,10,11,13,14,15,16,17,20,21,22,23,25,28,29,30,32,33,38,39,40];
  for (let i = 0; i < 48; i++) {
    const cell = document.createElement('div');
    cell.className = 'garden-plant' + (grown.includes(i) ? ' grown' : '');
    if (grown.includes(i)) {
      cell.textContent = plantEmojis[Math.floor(Math.random() * plantEmojis.length)];
    }
    grid.appendChild(cell);
  }
}

function addPlantToGarden() {
  const cells = document.querySelectorAll('.garden-plant:not(.grown)');
  if (cells.length === 0) return;
  const cell = cells[0];
  cell.classList.add('grown');
  cell.textContent = plantEmojis[Math.floor(Math.random() * plantEmojis.length)];
  cell.style.animation = 'fadeUp 0.6s ease';
}


/* ──────────── TOAST ──────────── */
function showToast() {
  const toast = document.getElementById('toast');
  toast.classList.remove('hidden');
  toast.style.animation = 'none';
  requestAnimationFrame(() => { toast.style.animation = 'slideInRight 0.4s cubic-bezier(0.34,1.56,0.64,1)'; });
  setTimeout(() => {
    toast.style.transition = 'opacity 0.5s ease';
    toast.style.opacity = '0';
    setTimeout(() => { toast.classList.add('hidden'); toast.style.opacity = '1'; }, 500);
  }, 3500);
}


/* ──────────── ADD MODAL ──────────── */
function showAddModal(tab) {
  document.getElementById('add-modal').classList.remove('hidden');
  switchModalTab(tab || 'task');
}

function closeAddModal() {
  document.getElementById('add-modal').classList.add('hidden');
}

function closeModalOnOverlay(e) {
  if (e.target === document.getElementById('add-modal')) closeAddModal();
}

document.querySelectorAll('.modal-tab').forEach(tab => {
  tab.addEventListener('click', () => switchModalTab(tab.dataset.mtab));
});

function switchModalTab(tabId) {
  document.querySelectorAll('.modal-tab').forEach(t => {
    t.classList.toggle('active', t.dataset.mtab === tabId);
  });
  document.querySelectorAll('.modal-panel').forEach(p => {
    p.classList.toggle('hidden', p.id !== 'mtab-' + tabId);
  });
}

/* ── ADD TASK ── */
function submitAddTask() {
  const panel    = document.getElementById('mtab-task');
  const inputs   = panel.querySelectorAll('input, select, textarea');
  const title    = inputs[0].value.trim();
  const category = inputs[1].value;
  const priority = inputs[2].value;
  const due      = inputs[3].value;
  const time     = inputs[4].value.trim();

  if (!title) {
    inputs[0].style.borderColor = 'rgba(248,113,113,0.6)';
    inputs[0].placeholder = 'Please enter a task name!';
    inputs[0].focus();
    setTimeout(() => { inputs[0].style.borderColor = ''; }, 2000);
    return;
  }

  const tagMap = { Work: 'work', Design: 'design', Learning: 'learning', Wellness: 'wellness', Personal: 'work' };
  const tagClass = tagMap[category] || 'work';
  const prioClass = { High: 'high', Medium: 'med', Low: 'low' }[priority] || 'med';

  // Add to Today's task list (home page)
  const todayList = document.getElementById('today-task-list');
  if (todayList) {
    const item = document.createElement('div');
    item.className = 'task-item';
    item.innerHTML = `
      <div class="task-check"></div>
      <div class="task-info">
        <span>${escHtml(title)}</span>
        <span class="task-tag ${tagClass}">${escHtml(category)}</span>
      </div>
      <span class="task-time">${escHtml(time || '—')}</span>`;
    todayList.appendChild(item);
    item.style.animation = 'fadeUp 0.4s ease both';
  }

  // Also add to Kanban "To Do" column
  const todoItems = document.querySelector('#panel-tasks .kanban-col:first-child .kanban-items');
  if (todoItems) {
    const card = document.createElement('div');
    card.className = 'kanban-card';
    card.draggable = true;
    card.innerHTML = `
      <div class="kc-priority ${prioClass}"></div>
      <p class="kc-title">${escHtml(title)}</p>
      <div class="kc-meta">
        <span class="task-tag ${tagClass}">${escHtml(category)}</span>
        <span class="kc-due">${due ? formatDate(due) : 'No due date'}</span>
      </div>
      <div class="kc-progress-bar"><div style="width:0%"></div></div>`;
    todoItems.appendChild(card);
    card.style.animation = 'fadeUp 0.4s ease both';

    // Update column count
    const countEl = todoItems.closest('.kanban-col').querySelector('.col-count');
    if (countEl) countEl.textContent = todoItems.children.length;
  }

  // Also add to focus task dropdown
  const sel = document.getElementById('focus-task');
  if (sel) {
    const opt = document.createElement('option');
    opt.textContent = title;
    sel.appendChild(opt);
  }

  // Reset & close
  inputs.forEach(i => { i.value = i.tagName === 'SELECT' ? i.options[0].value : ''; });
  closeAddModal();
  showMiniToast(`✅ Task "${title}" added!`);
}

/* ── ADD HABIT ── */
function submitAddHabit() {
  const panel   = document.getElementById('mtab-habit');
  const inputs  = panel.querySelectorAll('input, select');
  const name    = inputs[0].value.trim();
  const freq    = inputs[1].value;

  if (!name) {
    inputs[0].style.borderColor = 'rgba(248,113,113,0.6)';
    inputs[0].focus();
    setTimeout(() => { inputs[0].style.borderColor = ''; }, 2000);
    return;
  }

  // Pick selected emoji
  const selectedEmoji = panel.querySelector('.emoji-selected') || null;
  const emoji = selectedEmoji ? selectedEmoji.textContent : '🎯';

  const grid = document.querySelector('.habits-grid');
  if (grid) {
    const addCard = grid.querySelector('.add-habit-card');
    const card = document.createElement('div');
    card.className = 'habit-card';
    card.innerHTML = `
      <div class="habit-icon">${emoji}</div>
      <div class="habit-info">
        <p class="habit-name">${escHtml(name)}</p>
        <p class="habit-streak">🔥 0 day streak</p>
      </div>
      <div class="habit-week">
        <div class="hw-day">M</div><div class="hw-day">T</div><div class="hw-day">W</div>
        <div class="hw-day">T</div><div class="hw-day">F</div><div class="hw-day today">S</div>
        <div class="hw-day">S</div>
      </div>
      <div class="habit-progress-ring">
        <svg viewBox="0 0 40 40">
          <circle cx="20" cy="20" r="16" fill="none" stroke="rgba(255,255,255,0.1)" stroke-width="3"/>
          <circle cx="20" cy="20" r="16" fill="none" stroke="url(#hprNew)" stroke-width="3"
            stroke-dasharray="0 101" stroke-linecap="round" transform="rotate(-90 20 20)"/>
          <defs><linearGradient id="hprNew" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#4dd9c0"/><stop offset="100%" stop-color="#2563a8"/>
          </linearGradient></defs>
        </svg>
        <span>0%</span>
      </div>`;
    if (addCard) grid.insertBefore(card, addCard);
    else grid.appendChild(card);
    card.style.animation = 'fadeUp 0.4s ease both';
  }

  inputs.forEach(i => { i.value = i.tagName === 'SELECT' ? i.options[0].value : ''; });
  closeAddModal();
  showMiniToast(`🌱 Habit "${name}" created!`);
}

/* ── ADD GOAL ── */
function submitAddGoal() {
  const panel  = document.getElementById('mtab-goal');
  const inputs = panel.querySelectorAll('input, select, textarea');
  const title  = inputs[0].value.trim();
  const cat    = inputs[1].value;
  const due    = inputs[2].value;

  if (!title) {
    inputs[0].style.borderColor = 'rgba(248,113,113,0.6)';
    inputs[0].focus();
    setTimeout(() => { inputs[0].style.borderColor = ''; }, 2000);
    return;
  }

  const goalsList = document.querySelector('.goals-list');
  if (goalsList) {
    const card = document.createElement('div');
    card.className = 'goal-card';
    card.innerHTML = `
      <div class="goal-header">
        <div class="goal-icon-wrap">🎯</div>
        <div class="goal-title-block">
          <h4>${escHtml(title)}</h4>
          <p>${escHtml(cat)} ${due ? '• Due ' + formatDate(due) : ''}</p>
        </div>
        <span class="goal-status on-track">In Progress</span>
      </div>
      <div class="goal-progress">
        <div class="goal-progress-bar"><div style="width:0%"></div></div>
        <span>0%</span>
      </div>`;
    goalsList.appendChild(card);
    card.style.animation = 'fadeUp 0.4s ease both';
  }

  inputs.forEach(i => { i.value = i.tagName === 'SELECT' ? i.options[0].value : ''; });
  closeAddModal();
  showMiniToast(`🎯 Goal "${title}" created!`);
}

/* ── HELPERS ── */
function escHtml(str) {
  return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}
function formatDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}
function showMiniToast(msg) {
  const t = document.getElementById('toast');
  t.querySelector('.toast-title').textContent = msg;
  t.querySelector('.toast-sub').textContent   = 'Keep up the great work!';
  t.querySelector('.toast-emoji').textContent = '✨';
  t.classList.remove('hidden');
  t.style.animation = 'none';
  requestAnimationFrame(() => { t.style.animation = 'slideInRight 0.4s cubic-bezier(0.34,1.56,0.64,1)'; });
  clearTimeout(t._hideTimer);
  t._hideTimer = setTimeout(() => {
    t.style.transition = 'opacity 0.5s ease';
    t.style.opacity = '0';
    setTimeout(() => { t.classList.add('hidden'); t.style.opacity = '1'; }, 500);
  }, 3000);
}

// Wire up the emoji picker in the habit panel
document.addEventListener('click', (e) => {
  const picker = e.target.closest('.emoji-picker');
  if (picker) {
    const ch = e.target;
    if (ch === picker) return; // clicked gap
    picker.querySelectorAll('.emoji-selected').forEach(el => el.classList.remove('emoji-selected'));
    ch.classList.add('emoji-selected');
    ch.style.background = 'rgba(77,217,192,0.2)';
    ch.style.borderRadius = '4px';
    ch.style.outline = '2px solid var(--teal)';
    picker.querySelectorAll('span:not(.emoji-selected)').forEach(el => { el.style.background = ''; el.style.outline = ''; });
  }
});


/* ──────────── SEGMENT CONTROL (TASKS PAGE) ──────────── */
document.querySelectorAll('.seg-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.seg-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    document.querySelectorAll('.seg-panel').forEach(p => p.classList.remove('active'));
    const panel = document.getElementById('panel-' + btn.dataset.seg);
    if (panel) panel.classList.add('active');
  });
});


/* ──────────── SETTINGS TABS ──────────── */
document.querySelectorAll('.settings-nav-item[data-stab]').forEach(item => {
  item.addEventListener('click', () => {
    document.querySelectorAll('.settings-nav-item').forEach(i => i.classList.remove('active'));
    item.classList.add('active');
    document.querySelectorAll('.settings-panel').forEach(p => p.classList.remove('active'));
    const panel = document.getElementById('stab-' + item.dataset.stab);
    if (panel) panel.classList.add('active');
  });
});


/* ──────────── PREFERENCES — THEMES ──────────── */
const THEMES = {
  Aurora:   { '--bg-base': '#070f1c', '--bg-surface': '#0c1828', '--bg-card': 'rgba(13,26,46,0.72)', '--teal': '#4dd9c0', '--blue-bright': '#4fa8ff', '--border': 'rgba(77,217,192,0.12)', '--border-h': 'rgba(77,217,192,0.25)', '--text-primary': '#e8f4f2', '--text-secondary': '#7ca0b8', aurora1: [13,89,77], aurora2: [24,62,120], aurora3: [77,217,192], aurora4: [37,99,168] },
  Nebula:   { '--bg-base': '#0d0120', '--bg-surface': '#180535', '--bg-card': 'rgba(28,8,60,0.72)',  '--teal': '#c084fc', '--blue-bright': '#a78bfa', '--border': 'rgba(192,132,252,0.12)', '--border-h': 'rgba(192,132,252,0.25)', '--text-primary': '#f0e8ff', '--text-secondary': '#9c7ec4', aurora1: [80,20,140], aurora2: [50,10,100], aurora3: [160,80,220], aurora4: [100,40,180] },
  Ember:    { '--bg-base': '#150500', '--bg-surface': '#230a00', '--bg-card': 'rgba(40,12,0,0.72)',  '--teal': '#fb923c', '--blue-bright': '#f87171', '--border': 'rgba(251,146,60,0.12)',  '--border-h': 'rgba(251,146,60,0.25)',  '--text-primary': '#fff0e8', '--text-secondary': '#b87a5a', aurora1: [120,40,10], aurora2: [180,70,20], aurora3: [220,100,30], aurora4: [160,50,15] },
  Arctic:   { '--bg-base': '#e8f0ff', '--bg-surface': '#d8e8ff', '--bg-card': 'rgba(220,235,255,0.85)', '--teal': '#2563a8', '--blue-bright': '#3b82f6', '--border': 'rgba(37,99,168,0.15)',  '--border-h': 'rgba(37,99,168,0.35)',  '--text-primary': '#0f1f3a', '--text-secondary': '#4a6080', aurora1: [180,210,255], aurora2: [150,190,255], aurora3: [100,160,255], aurora4: [130,175,255] },
  Forest:   { '--bg-base': '#020f06', '--bg-surface': '#041a0b', '--bg-card': 'rgba(5,25,12,0.72)',  '--teal': '#4ade80', '--blue-bright': '#86efac', '--border': 'rgba(74,222,128,0.12)',  '--border-h': 'rgba(74,222,128,0.25)',  '--text-primary': '#e8ffe8', '--text-secondary': '#6aaa7a', aurora1: [10,80,30], aurora2: [20,100,45], aurora3: [50,180,80], aurora4: [15,60,25] },
  Void:     { '--bg-base': '#050505', '--bg-surface': '#0f0f0f', '--bg-card': 'rgba(18,18,18,0.85)', '--teal': '#e2e8f0', '--blue-bright': '#94a3b8', '--border': 'rgba(226,232,240,0.1)',   '--border-h': 'rgba(226,232,240,0.2)',  '--text-primary': '#f8fafc', '--text-secondary': '#64748b', aurora1: [30,30,35], aurora2: [20,20,25], aurora3: [50,55,65], aurora4: [40,40,50] },
};

// Expose aurora layer colors so the canvas can re-read them on theme change
let currentAuroraColors = null;

// Theme swatch click — use event delegation so it works regardless of which child is clicked
document.addEventListener('click', (e) => {
  const swatch = e.target.closest('.theme-swatch');
  if (!swatch) return;

  document.querySelectorAll('.theme-swatch').forEach(s => s.classList.remove('active'));
  swatch.classList.add('active');

  // Get name from the <span> label inside the swatch
  const nameEl = swatch.querySelector('span');
  if (!nameEl) return;
  const name = nameEl.textContent.trim();
  const theme = THEMES[name];
  if (!theme) { console.warn('No theme found for:', name); return; }

  const root = document.documentElement;
  Object.entries(theme).forEach(([key, val]) => {
    if (key.startsWith('--')) root.style.setProperty(key, val);
  });

  // Update aurora canvas colors
  if (theme.aurora1) {
    currentAuroraColors = [theme.aurora1, theme.aurora2, theme.aurora3, theme.aurora4];
  }

  // Swap body background
  document.body.style.background = theme['--bg-base'];

  // Visual feedback pulse
  swatch.style.transform = 'scale(0.93)';
  swatch.style.transition = 'transform 0.12s ease';
  setTimeout(() => { swatch.style.transform = 'scale(1.04)'; }, 120);
  setTimeout(() => { swatch.style.transform = ''; }, 260);

  // Show mini confirmation
  showMiniToast(`🎨 ${name} theme applied!`);
});


/* ──────────── PREFERENCES — PLANTS & POTS ──────────── */
document.querySelectorAll('.plant-preview:not(.locked)').forEach(preview => {
  preview.addEventListener('click', () => {
    document.querySelectorAll('.plant-preview').forEach(p => p.classList.remove('active'));
    preview.classList.add('active');
  });
});

document.querySelectorAll('.pot-swatch').forEach(swatch => {
  swatch.addEventListener('click', () => {
    document.querySelectorAll('.pot-swatch').forEach(s => s.classList.remove('active'));
    swatch.classList.add('active');
  });
});


/* ──────────── PREFERENCES — AMBIENT SOUNDS ──────────── */
// Web Audio context + per-sound oscillator nodes
let audioCtx = null;
const soundNodes = new Map(); // key = emoji text, value = { source, gainNode }

// Synthesised ambient tones using Web Audio API (no external files needed)
const SOUND_CONFIGS = {
  '🌊': { type: 'ocean'     },
  '🌧': { type: 'rain'      },
  '🔥': { type: 'fire'      },
  '☕': { type: 'cafe'      },
  '🌲': { type: 'forest'    },
};

function getAudioCtx() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}

function createNoiseBuffer(ctx, durationSec) {
  const sampleRate  = ctx.sampleRate;
  const frameCount  = sampleRate * durationSec;
  const buffer      = ctx.createBuffer(1, frameCount, sampleRate);
  const data        = buffer.getChannelData(0);
  for (let i = 0; i < frameCount; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

function buildSoundChain(ctx, type, volNode) {
  const noiseBuffer = createNoiseBuffer(ctx, 4);

  function makeNoise() {
    const src = ctx.createBufferSource();
    src.buffer  = noiseBuffer;
    src.loop    = true;
    return src;
  }

  switch (type) {
    case 'ocean': {
      const src    = makeNoise();
      const filter = ctx.createBiquadFilter();
      filter.type            = 'lowpass';
      filter.frequency.value = 400;
      filter.Q.value         = 0.5;

      // LFO for wave rhythm
      const lfo     = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.value = 0.15;
      lfoGain.gain.value  = 250;
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);
      lfo.start();

      src.connect(filter);
      filter.connect(volNode);
      src.start();
      return { source: src, extras: [lfo] };
    }
    case 'rain': {
      const src    = makeNoise();
      const filter = ctx.createBiquadFilter();
      filter.type            = 'bandpass';
      filter.frequency.value = 2000;
      filter.Q.value         = 0.3;

      const filter2 = ctx.createBiquadFilter();
      filter2.type            = 'highpass';
      filter2.frequency.value = 800;

      src.connect(filter);
      filter.connect(filter2);
      filter2.connect(volNode);
      src.start();
      return { source: src, extras: [] };
    }
    case 'fire': {
      const src    = makeNoise();
      const filter = ctx.createBiquadFilter();
      filter.type            = 'lowpass';
      filter.frequency.value = 300;
      filter.Q.value         = 1.5;

      const lfo     = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.value = 0.8;
      lfoGain.gain.value  = 120;
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);
      lfo.start();

      src.connect(filter);
      filter.connect(volNode);
      src.start();
      return { source: src, extras: [lfo] };
    }
    case 'cafe': {
      const src    = makeNoise();
      const filter = ctx.createBiquadFilter();
      filter.type            = 'bandpass';
      filter.frequency.value = 1200;
      filter.Q.value         = 0.8;
      src.connect(filter);
      filter.connect(volNode);
      src.start();

      // Add occasional soft "chatter" tones
      const osc = ctx.createOscillator();
      const oscGain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = 280;
      oscGain.gain.value  = 0.01;
      osc.connect(oscGain);
      oscGain.connect(volNode);
      osc.start();
      return { source: src, extras: [osc] };
    }
    case 'forest':
    default: {
      const src    = makeNoise();
      const filter = ctx.createBiquadFilter();
      filter.type            = 'bandpass';
      filter.frequency.value = 900;
      filter.Q.value         = 0.4;

      const lfo     = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.value = 0.05;
      lfoGain.gain.value  = 400;
      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);
      lfo.start();

      src.connect(filter);
      filter.connect(volNode);
      src.start();
      return { source: src, extras: [lfo] };
    }
  }
}

function toggleSound(el) {
  // Don't trigger if user clicked the volume slider itself
  if (window._lastSoundEvent && window._lastSoundEvent.target &&
      window._lastSoundEvent.target.classList.contains('vol-slider')) return;

  const emojiEl = el.querySelector('.sound-emoji');
  if (!emojiEl) return;
  const emoji     = emojiEl.textContent.trim();
  const volSlider = el.querySelector('.vol-slider');
  const volume    = volSlider ? (parseInt(volSlider.value) / 100) * 0.35 : 0.15;

  if (soundNodes.has(emoji)) {
    // STOP
    const { source, gainNode, extras } = soundNodes.get(emoji);
    try {
      const ctx = getAudioCtx();
      gainNode.gain.setTargetAtTime(0, ctx.currentTime, 0.3);
      setTimeout(() => {
        try { source.stop(); } catch(e2) {}
        extras.forEach(x => { try { x.stop(); } catch(e2) {} });
        try { gainNode.disconnect(); } catch(e2) {}
      }, 500);
    } catch(err) { console.warn('Stop error:', err); }
    soundNodes.delete(emoji);
    el.classList.remove('active');
  } else {
    // START
    try {
      const ctx      = getAudioCtx();
      const gainNode = ctx.createGain();
      gainNode.gain.setValueAtTime(0, ctx.currentTime);
      gainNode.gain.setTargetAtTime(volume, ctx.currentTime, 0.6);
      gainNode.connect(ctx.destination);

      const soundType = SOUND_CONFIGS[emoji] ? SOUND_CONFIGS[emoji].type : 'forest';
      const { source, extras } = buildSoundChain(ctx, soundType, gainNode);
      soundNodes.set(emoji, { source, gainNode, extras });
      el.classList.add('active');
    } catch(err) {
      console.warn('Audio start error:', err);
      el.classList.remove('active');
    }
  }
}

// Track last click target to prevent vol-slider triggering sound toggle
document.addEventListener('mousedown', (e) => { window._lastSoundEvent = e; }, true);

// Update volume live when slider changes (without toggling on/off)
document.querySelectorAll('.vol-slider').forEach(slider => {
  slider.addEventListener('input', (e) => {
    e.stopPropagation();
    const item  = slider.closest('.sound-item');
    const emoji = item.querySelector('.sound-emoji').textContent.trim();
    if (soundNodes.has(emoji)) {
      const { gainNode } = soundNodes.get(emoji);
      const vol = (parseInt(slider.value) / 100) * 0.35;
      gainNode.gain.setTargetAtTime(vol, getAudioCtx().currentTime, 0.1);
    }
  });
  // Prevent slider clicks from bubbling up to the sound-item onclick
  slider.addEventListener('click', (e) => e.stopPropagation());
  slider.addEventListener('mousedown', (e) => e.stopPropagation());
});


/* ──────────── PREFERENCES — STEPPERS ──────────── */
function stepNum(btn, delta) {
  const stepper = btn.closest('.num-stepper');
  const span = stepper.querySelector('span');
  let val = parseInt(span.textContent) + delta;
  val = Math.max(1, val);
  span.textContent = val;
}


/* ──────────── ANALYTICS CHARTS ──────────── */
function drawFocusChart() {
  const canvas = document.getElementById('focusChartCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  canvas.width = canvas.parentElement.offsetWidth || 700;
  canvas.height = 200;
  const W = canvas.width, H = canvas.height;
  ctx.clearRect(0, 0, W, H);

  const days = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
  const focusData  = [120, 180, 90, 210, 150, 240, 100];
  const breakData  = [25, 35, 20, 42, 30, 50, 22];
  const maxVal = 280;
  const pad = { left: 36, right: 20, top: 16, bottom: 32 };
  const chartW = W - pad.left - pad.right;
  const chartH = H - pad.top - pad.bottom;
  const barW = chartW / days.length;

  // Grid lines
  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    const y = pad.top + (chartH / 4) * i;
    ctx.beginPath(); ctx.moveTo(pad.left, y); ctx.lineTo(W - pad.right, y); ctx.stroke();
  }

  // Y labels
  ctx.fillStyle = 'rgba(124,160,184,0.7)';
  ctx.font = '10px DM Sans';
  ctx.textAlign = 'right';
  for (let i = 0; i <= 4; i++) {
    const val = Math.round(maxVal - (maxVal / 4) * i);
    const y   = pad.top + (chartH / 4) * i;
    ctx.fillText(val + 'm', pad.left - 6, y + 4);
  }

  // Draw focus bars (area style)
  const focusGrad = ctx.createLinearGradient(0, pad.top, 0, H - pad.bottom);
  focusGrad.addColorStop(0, 'rgba(77,217,192,0.5)');
  focusGrad.addColorStop(1, 'rgba(77,217,192,0.05)');

  ctx.beginPath();
  ctx.moveTo(pad.left, H - pad.bottom);
  days.forEach((_, i) => {
    const x = pad.left + barW * i + barW / 2;
    const y = pad.top + chartH - (focusData[i] / maxVal) * chartH;
    if (i === 0) ctx.lineTo(x, y);
    else {
      const px = pad.left + barW * (i - 1) + barW / 2;
      const py = pad.top + chartH - (focusData[i - 1] / maxVal) * chartH;
      const cpx = (px + x) / 2;
      ctx.bezierCurveTo(cpx, py, cpx, y, x, y);
    }
  });
  ctx.lineTo(pad.left + chartW, H - pad.bottom);
  ctx.closePath();
  ctx.fillStyle = focusGrad;
  ctx.fill();

  // Focus line
  const focusLineGrad = ctx.createLinearGradient(pad.left, 0, W - pad.right, 0);
  focusLineGrad.addColorStop(0, '#4dd9c0');
  focusLineGrad.addColorStop(1, '#4fa8ff');
  ctx.beginPath();
  ctx.strokeStyle = focusLineGrad;
  ctx.lineWidth = 2.5;
  days.forEach((_, i) => {
    const x = pad.left + barW * i + barW / 2;
    const y = pad.top + chartH - (focusData[i] / maxVal) * chartH;
    if (i === 0) ctx.moveTo(x, y);
    else {
      const px = pad.left + barW * (i - 1) + barW / 2;
      const py = pad.top + chartH - (focusData[i - 1] / maxVal) * chartH;
      const cpx = (px + x) / 2;
      ctx.bezierCurveTo(cpx, py, cpx, y, x, y);
    }
  });
  ctx.stroke();

  // Break dots
  days.forEach((_, i) => {
    const x = pad.left + barW * i + barW / 2;
    const y = pad.top + chartH - (breakData[i] / maxVal) * chartH;
    ctx.beginPath();
    ctx.arc(x, y, 4, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(79,168,255,0.8)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(79,168,255,0.3)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  });

  // Glow dots on focus line
  days.forEach((_, i) => {
    const x = pad.left + barW * i + barW / 2;
    const y = pad.top + chartH - (focusData[i] / maxVal) * chartH;
    ctx.beginPath();
    ctx.arc(x, y, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#4dd9c0';
    ctx.shadowColor = '#4dd9c0';
    ctx.shadowBlur = 12;
    ctx.fill();
    ctx.shadowBlur = 0;
  });

  // X labels
  ctx.fillStyle = 'rgba(124,160,184,0.7)';
  ctx.font = '11px DM Sans';
  ctx.textAlign = 'center';
  days.forEach((day, i) => {
    const x = pad.left + barW * i + barW / 2;
    ctx.fillText(day, x, H - 8);
  });
}


function drawDonutChart() {
  const canvas = document.getElementById('donutChart');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const W = canvas.width = 180;
  const H = canvas.height = 180;
  const cx = W / 2, cy = H / 2, r = 72, inner = 50;

  const slices = [
    { val: 42, color: '#4dd9c0' },
    { val: 28, color: '#818cf8' },
    { val: 18, color: '#34d399' },
    { val: 12, color: '#f472b6' },
  ];
  const total = slices.reduce((s, sl) => s + sl.val, 0);

  ctx.clearRect(0, 0, W, H);
  let angle = -Math.PI / 2;
  slices.forEach(slice => {
    const sweep = (slice.val / total) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, r, angle, angle + sweep);
    ctx.closePath();
    ctx.fillStyle = slice.color;
    ctx.shadowColor = slice.color;
    ctx.shadowBlur = 10;
    ctx.fill();
    ctx.shadowBlur = 0;
    angle += sweep;
  });

  // Inner hole
  ctx.beginPath();
  ctx.arc(cx, cy, inner, 0, Math.PI * 2);
  ctx.fillStyle = '#0d1828';
  ctx.fill();
}


/* ──────────── HEATMAP ──────────── */
function initHeatmap() {
  const grid = document.getElementById('heatmap-grid');
  if (!grid) return;
  grid.innerHTML = '';
  for (let i = 0; i < 98; i++) {
    const cell = document.createElement('div');
    cell.className = 'hm-cell';
    const intensity = Math.random();
    cell.style.background = `rgba(77,217,192,${intensity * 0.85 + 0.05})`;
    grid.appendChild(cell);
  }
}


/* ──────────── KEYBOARD SHORTCUTS ──────────── */
document.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
  if (e.code === 'Space') {
    e.preventDefault();
    const appScreen = document.getElementById('screen-app');
    if (!appScreen.classList.contains('hidden')) toggleTimer();
  }
  if (e.code === 'Escape') {
    closeAddModal();
  }
  if (e.code === 'KeyN' && (e.metaKey || e.ctrlKey)) {
    e.preventDefault();
    showAddModal();
  }
});


/* ──────────── RESPONSIVE RESIZE ──────────── */
window.addEventListener('resize', () => {
  const analyticsPage = document.getElementById('page-analytics');
  if (analyticsPage && !analyticsPage.classList.contains('hidden')) {
    drawFocusChart();
  }
});


/* ──────────── TASK CHECK TOGGLES ──────────── */
document.addEventListener('click', (e) => {
  const check = e.target.closest('.task-check:not(.done)');
  if (check) {
    const item = check.closest('.task-item');
    if (item) {
      item.classList.toggle('done');
      if (item.classList.contains('done')) {
        check.classList.add('done');
        check.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>';
        check.querySelector('svg').style.width = '10px';
        check.querySelector('svg').style.height = '10px';
        check.querySelector('svg').style.color = '#070f1c';
      } else {
        check.classList.remove('done');
        check.innerHTML = '';
      }
    }
  }
});


/* ──────────── DRAG & DROP (KANBAN) ──────────── */
let dragCard = null;

document.addEventListener('dragstart', (e) => {
  if (e.target.classList.contains('kanban-card')) {
    dragCard = e.target;
    e.target.style.opacity = '0.4';
  }
});

document.addEventListener('dragend', (e) => {
  if (e.target.classList.contains('kanban-card')) {
    e.target.style.opacity = '1';
    dragCard = null;
  }
});

document.addEventListener('dragover', (e) => {
  e.preventDefault();
  const items = document.querySelector('.kanban-items:hover');
  if (items && dragCard) {
    items.style.background = 'rgba(77,217,192,0.05)';
    items.style.border = '1px dashed rgba(77,217,192,0.3)';
    items.style.borderRadius = '8px';
  }
});

document.addEventListener('dragleave', (e) => {
  const items = e.target.closest('.kanban-items');
  if (items) {
    items.style.background = '';
    items.style.border = '';
  }
});

document.addEventListener('drop', (e) => {
  e.preventDefault();
  const items = e.target.closest('.kanban-items');
  if (items && dragCard) {
    items.appendChild(dragCard);
    items.style.background = '';
    items.style.border = '';
  }
});


/* ──────────── SMOOTH NAV INDICATOR ──────────── */
// Subtle glow under active page header based on which page we're on
function updateHeaderGlow(pageId) {
  // future enhancement hook
}


/* ──────────── INIT ON LOAD ──────────── */
document.addEventListener('DOMContentLoaded', () => {
  // Ensure timer display is ready
  updateTimerDisplay();

  // Subtle entrance animation for auth card inputs
  document.querySelectorAll('.auth-card input').forEach((inp, i) => {
    inp.style.animationDelay = (i * 0.06) + 's';
    inp.style.animation = 'fadeUp 0.5s ease both';
  });
});
