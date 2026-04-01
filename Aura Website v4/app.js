/* ═══════════════════════════════════════════════════
   AURA — APP.JS v2 (Full rewrite with all fixes)
═══════════════════════════════════════════════════ */

/* ──────────── AURORA CANVAS ──────────── */
(function initAurora() {
  const canvas = document.getElementById('aurora-canvas');
  const ctx = canvas.getContext('2d');
  let W, H, t = 0;

  function resize() { W = canvas.width = window.innerWidth; H = canvas.height = window.innerHeight; }
  window.addEventListener('resize', resize);
  resize();

  const layers = [
    { color1: [13, 89, 77],   speed: 0.0004, amp: 0.28, phase: 0 },
    { color1: [24, 62, 120],  speed: 0.0003, amp: 0.22, phase: 2 },
    { color1: [77, 217, 192], speed: 0.0006, amp: 0.15, phase: 4 },
    { color1: [37, 99, 168],  speed: 0.0005, amp: 0.18, phase: 1 },
  ];

  function drawLayer(layer, time) {
    const phase = time * layer.speed;
    const y1 = H * (0.2 + Math.sin(phase + layer.phase) * layer.amp);
    const y2 = H * (0.5 + Math.cos(phase * 1.3 + layer.phase + 1) * layer.amp * 0.8);
    const grad = ctx.createLinearGradient(0, y1 - H * 0.3, 0, y2 + H * 0.3);
    grad.addColorStop(0, `rgba(${layer.color1.join(',')}, 0)`);
    grad.addColorStop(0.5, `rgba(${layer.color1.join(',')}, 0.12)`);
    grad.addColorStop(1, `rgba(${layer.color1.join(',')}, 0)`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
  }

  function animate(timestamp) {
    t = timestamp;
    ctx.clearRect(0, 0, W, H);
    const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg-base').trim() || '#070f1c';
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    layers.forEach(l => drawLayer(l, t));
    requestAnimationFrame(animate);
  }
  requestAnimationFrame(animate);
})();


/* ──────────── STATE ──────────── */
const state = {
  tasks: [],      // { id, title, category, priority, due, time, notes, done, focusSeconds, taskFocusSeconds }
  habits: [],     // { id, emoji, name, freq, streak, days }
  goals: [],      // { id, title, category, due, why, milestones, progress }
  sessions: [],   // { date, seconds, category }
  totalFocusSeconds: 0,
  todayFocusSeconds: 0,
  streak: 0,
  plantsUnlocked: 0,
  dailyGoalHours: 2,
  selectedPlant: 'fern',
  todayDate: new Date().toDateString(),
};

let nextId = 1;
function genId() { return nextId++; }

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
    updateAnalytics();
    initHeatmap();
    updateTodayTaskCount();
    updateGardenProgress();
    updatePlantUnlocks();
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
    setTimeout(() => { authScreen.style.opacity = '1'; authScreen.style.transition = 'opacity 0.4s ease'; }, 50);
    resetTimer();
  }, 400);
}


/* ──────────── NAVIGATION ──────────── */
document.querySelectorAll('.nav-item[data-page]').forEach(item => {
  item.addEventListener('click', (e) => { e.preventDefault(); navigateTo(item.dataset.page); });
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
  if (pageId === 'analytics') { setTimeout(() => { updateAnalytics(); drawFocusChart(); drawDonutChart(); }, 100); }
}


/* ──────────── TIMER ──────────── */
let timerInterval = null;
let timerRunning  = false;
let totalSeconds  = 25 * 60;
let remainSeconds = 25 * 60;
let sessionCount  = 0;
let activeTaskId  = null;       // currently focused task ID
let activeTaskSeconds = 0;      // seconds accumulated on active task this session

const CIRCUMFERENCE = 2 * Math.PI * 95;

function updateTimerDisplay() {
  const m = Math.floor(remainSeconds / 60);
  const s = remainSeconds % 60;
  document.getElementById('timer-display').textContent = String(m).padStart(2,'0') + ':' + String(s).padStart(2,'0');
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
    if (!leaves.innerHTML) leaves.innerHTML = '<div class="leaf"></div><div class="leaf right"></div>';
  }
  if (progress > 0.85 && bloom) { bloom.classList.add('visible'); bloom.textContent = '🌸'; }
  else if (bloom) bloom.classList.remove('visible');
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
      // Track today focus seconds
      state.todayFocusSeconds++;
      state.totalFocusSeconds++;
      // Track active task seconds
      if (activeTaskId !== null) {
        activeTaskSeconds++;
        const task = state.tasks.find(t => t.id === activeTaskId);
        if (task) {
          task.focusSeconds = (task.focusSeconds || 0) + 1;
          task.taskFocusSeconds = task.focusSeconds;
          updateTaskTimerDisplay(task);
          updateTaskPostCard(task.id);
        }
      }
      updateTimerDisplay();
      updateGardenProgress();
      updateMiniStats();
    }, 1000);
  }
}

function updateTaskTimerDisplay(task) {
  const attDisplay = document.getElementById('att-time-display');
  if (attDisplay && task) {
    const s = task.focusSeconds || 0;
    const m = Math.floor(s / 60);
    const sec = s % 60;
    attDisplay.textContent = m + 'm ' + sec + 's';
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
  if (bloom)  bloom.classList.remove('visible');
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
  updateAnalytics();
  // Record session
  const task = activeTaskId !== null ? state.tasks.find(t => t.id === activeTaskId) : null;
  state.sessions.push({ date: new Date().toDateString(), seconds: totalSeconds, category: task ? task.category : 'Work' });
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

// Focus task select
function onFocusTaskChange(sel) {
  const val = sel.value;
  if (!val) {
    activeTaskId = null;
    activeTaskSeconds = 0;
    document.getElementById('active-task-timer').classList.add('hidden');
    return;
  }
  activeTaskId = parseInt(val);
  activeTaskSeconds = 0;
  const task = state.tasks.find(t => t.id === activeTaskId);
  const attEl = document.getElementById('active-task-timer');
  attEl.classList.remove('hidden');
  const btn = document.getElementById('att-tick-btn');
  if (task && task.done) {
    btn.classList.add('ticked');
  } else {
    btn.classList.remove('ticked');
  }
  updateTaskTimerDisplay(task);
}

function tickActiveTask() {
  if (activeTaskId === null) return;
  const task = state.tasks.find(t => t.id === activeTaskId);
  if (!task) return;
  task.done = !task.done;
  const btn = document.getElementById('att-tick-btn');
  btn.classList.toggle('ticked', task.done);
  updateTaskPostCard(task.id);
  updateTodayTaskInList(task);
  updateTodayTaskCount();
  updateAnalytics();
  showMiniToast(task.done ? `✅ "${task.title}" marked complete!` : `↩️ "${task.title}" marked incomplete`);
}

window.addEventListener('DOMContentLoaded', () => {
  const ringEl = document.querySelector('.timer-ring');
  if (ringEl) {
    const defs = document.createElementNS('http://www.w3.org/2000/svg','defs');
    defs.innerHTML = `<linearGradient id="timerGrad" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#4dd9c0"/><stop offset="50%" stop-color="#3ab5a0"/><stop offset="100%" stop-color="#4fa8ff"/></linearGradient>`;
    ringEl.insertBefore(defs, ringEl.firstChild);
  }
  updateTimerDisplay();
  document.querySelectorAll('.auth-card input').forEach((inp, i) => {
    inp.style.animationDelay = (i * 0.06) + 's';
    inp.style.animation = 'fadeUp 0.5s ease both';
  });
});


/* ──────────── GARDEN & STREAK ──────────── */
const plantEmojis = ['🌱','🌿','🍃','🌾','🌲','🎋','🌸','🌺','🌻','🌼'];

function initGarden() {
  const grid = document.getElementById('garden-grid');
  if (!grid) return;
  grid.innerHTML = '';
  for (let i = 0; i < 48; i++) {
    const cell = document.createElement('div');
    cell.className = 'garden-plant';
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
  state.plantsUnlocked++;
  updateAnalytics();
}

function adjustGoal(delta) {
  state.dailyGoalHours = Math.max(0.5, Math.min(12, state.dailyGoalHours + delta));
  document.getElementById('gdg-hours').textContent = state.dailyGoalHours;
  updateGardenProgress();
}

function updateGardenProgress() {
  const goalSecs = state.dailyGoalHours * 3600;
  const pct = Math.min(100, (state.todayFocusSeconds / goalSecs) * 100);
  const fill = document.getElementById('gdg-fill');
  const status = document.getElementById('gdg-status');
  const badge = document.getElementById('streak-badge');
  if (fill) {
    fill.style.width = pct + '%';
    if (pct >= 100) {
      fill.classList.add('goal-reached');
      // Check if streak should update
      const today = new Date().toDateString();
      if (today !== state.lastStreakDate) {
        state.streak++;
        state.lastStreakDate = today;
        if (badge) badge.textContent = '🔥 ' + state.streak + ' day' + (state.streak !== 1 ? 's' : '');
        updatePlantUnlocks();
        showMiniToast('🎉 Daily goal reached! New plant unlocked!');
        setTimeout(addPlantToGarden, 1000);
      }
    } else {
      fill.classList.remove('goal-reached');
    }
  }
  if (status) {
    const h = Math.floor(state.todayFocusSeconds / 3600);
    const m = Math.floor((state.todayFocusSeconds % 3600) / 60);
    status.textContent = h + 'h ' + m + 'm / ' + state.dailyGoalHours + 'h today';
  }
  if (badge) badge.textContent = '🔥 ' + state.streak + ' day' + (state.streak !== 1 ? 's' : '');
}

function updatePlantUnlocks() {
  const streak = state.streak;
  const milestones = [0, 1, 3, 5, 7, 14]; // fern always unlocked
  const previews = document.querySelectorAll('.plant-preview');
  previews.forEach((p, i) => {
    const needed = milestones[i] || 0;
    if (streak >= needed) {
      p.classList.remove('locked');
      p.style.cursor = 'pointer';
      const overlay = p.querySelector('.lock-overlay');
      if (overlay) overlay.remove();
    }
  });
  // Re-wire click events
  document.querySelectorAll('.plant-preview:not(.locked)').forEach(preview => {
    preview.onclick = () => {
      document.querySelectorAll('.plant-preview').forEach(p => p.classList.remove('active'));
      preview.classList.add('active');
      state.selectedPlant = preview.dataset.plant;
    };
  });
}

function updateMiniStats() {
  const h = Math.floor(state.todayFocusSeconds / 3600);
  const m = Math.floor((state.todayFocusSeconds % 3600) / 60);
  const todayEl = document.getElementById('stat-today-time');
  if (todayEl) todayEl.textContent = h + 'h ' + m + 'm';
  const streakEl = document.getElementById('stat-streak-val');
  if (streakEl) streakEl.textContent = state.streak;
  const doneCount = state.tasks.filter(t => t.done).length;
  const totalCount = state.tasks.length;
  const rateEl = document.getElementById('stat-complete-rate');
  if (rateEl) rateEl.textContent = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) + '%' : '0%';
}


/* ──────────── TOAST ──────────── */
function showToast() {
  const toast = document.getElementById('toast');
  toast.querySelector('.toast-title').textContent = 'Session Complete!';
  toast.querySelector('.toast-sub').textContent   = 'Your plant has grown. Great work!';
  toast.querySelector('.toast-emoji').textContent = '🌿';
  toast.classList.remove('hidden');
  toast.style.animation = 'none';
  requestAnimationFrame(() => { toast.style.animation = 'slideInRight 0.4s cubic-bezier(0.34,1.56,0.64,1)'; });
  clearTimeout(toast._hideTimer);
  toast._hideTimer = setTimeout(() => {
    toast.style.transition = 'opacity 0.5s ease';
    toast.style.opacity = '0';
    setTimeout(() => { toast.classList.add('hidden'); toast.style.opacity = '1'; }, 500);
  }, 3500);
}

function showMiniToast(msg, sub) {
  const t = document.getElementById('toast');
  t.querySelector('.toast-title').textContent = msg;
  t.querySelector('.toast-sub').textContent   = sub || 'Keep up the great work!';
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


/* ──────────── ADD MODAL ──────────── */
function showAddModal(tab) {
  document.getElementById('add-modal').classList.remove('hidden');
  switchModalTab(tab || 'task');
}
function closeAddModal() { document.getElementById('add-modal').classList.add('hidden'); }
function closeModalOnOverlay(e) { if (e.target === document.getElementById('add-modal')) closeAddModal(); }

document.querySelectorAll('.modal-tab').forEach(tab => {
  tab.addEventListener('click', () => switchModalTab(tab.dataset.mtab));
});

function switchModalTab(tabId) {
  document.querySelectorAll('.modal-tab').forEach(t => t.classList.toggle('active', t.dataset.mtab === tabId));
  document.querySelectorAll('.modal-panel').forEach(p => p.classList.toggle('hidden', p.id !== 'mtab-' + tabId));
}


/* ── ADD TASK ── */
function submitAddTask() {
  const title    = document.getElementById('task-name-input').value.trim();
  const category = document.getElementById('task-category-input').value;
  const priority = document.getElementById('task-priority-input').value;
  const due      = document.getElementById('task-due-input').value;
  const time     = document.getElementById('task-time-input').value.trim();
  const notes    = document.getElementById('task-notes-input').value.trim();

  if (!title) {
    const inp = document.getElementById('task-name-input');
    inp.style.borderColor = 'rgba(248,113,113,0.6)';
    inp.placeholder = 'Please enter a task name!';
    inp.focus();
    setTimeout(() => { inp.style.borderColor = ''; }, 2000);
    return;
  }

  const task = { id: genId(), title, category, priority, due, time, notes, done: false, focusSeconds: 0 };
  state.tasks.push(task);

  // Add to Today's task list
  addTaskToTodayList(task);

  // Add to focus dropdown
  const sel = document.getElementById('focus-task');
  if (sel) {
    const opt = document.createElement('option');
    opt.value = task.id;
    opt.textContent = title;
    sel.appendChild(opt);
  }

  // Add post card
  addTaskPostCard(task);

  // Reset inputs
  document.getElementById('task-name-input').value = '';
  document.getElementById('task-due-input').value = '';
  document.getElementById('task-time-input').value = '';
  document.getElementById('task-notes-input').value = '';

  closeAddModal();
  updateTodayTaskCount();
  showMiniToast(`✅ Task "${title}" added!`);
}

/* ── ADD HABIT ── */
function submitAddHabit() {
  const name = document.getElementById('habit-name-input').value.trim();
  const freq = document.getElementById('habit-freq-input').value;

  if (!name) {
    const inp = document.getElementById('habit-name-input');
    inp.style.borderColor = 'rgba(248,113,113,0.6)';
    inp.focus();
    setTimeout(() => { inp.style.borderColor = ''; }, 2000);
    return;
  }

  const panel = document.getElementById('mtab-habit');
  const selectedEmoji = panel.querySelector('.emoji-selected');
  const emoji = selectedEmoji ? selectedEmoji.textContent : '🎯';

  const habit = { id: genId(), name, emoji, freq, streak: 0, days: [false,false,false,false,false,false,false] };
  state.habits.push(habit);
  addHabitPostCard(habit);

  document.getElementById('habit-name-input').value = '';
  closeAddModal();
  showMiniToast(`🌱 Habit "${name}" created!`);
}

/* ── ADD GOAL ── */
function submitAddGoal() {
  const title      = document.getElementById('goal-name-input').value.trim();
  const category   = document.getElementById('goal-cat-input').value;
  const due        = document.getElementById('goal-date-input').value;
  const why        = document.getElementById('goal-why-input').value.trim();
  const milestones = document.getElementById('goal-milestones-input').value.trim()
    .split('\n').filter(l => l.trim()).slice(0, 5);

  if (!title) {
    const inp = document.getElementById('goal-name-input');
    inp.style.borderColor = 'rgba(248,113,113,0.6)';
    inp.focus();
    setTimeout(() => { inp.style.borderColor = ''; }, 2000);
    return;
  }

  const goal = { id: genId(), title, category, due, why, milestones, progress: 0 };
  state.goals.push(goal);
  addGoalPostCard(goal);

  document.getElementById('goal-name-input').value = '';
  document.getElementById('goal-date-input').value = '';
  document.getElementById('goal-why-input').value = '';
  document.getElementById('goal-milestones-input').value = '';
  closeAddModal();
  showMiniToast(`🎯 Goal "${title}" created!`);
}


/* ──────────── POST CARD RENDERING ──────────── */
function addTaskToTodayList(task) {
  const todayList = document.getElementById('today-task-list');
  const empty = document.getElementById('today-empty');
  if (empty) empty.remove();

  const tagMap = { Work: 'work', Design: 'design', Learning: 'learning', Wellness: 'wellness', Personal: 'work' };
  const tagClass = tagMap[task.category] || 'work';

  const item = document.createElement('div');
  item.className = 'task-item' + (task.done ? ' done' : '');
  item.dataset.taskId = task.id;
  item.innerHTML = `
    <div class="task-check ${task.done ? 'done' : ''}" data-task-check="${task.id}">
      ${task.done ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" style="width:10px;height:10px;color:#070f1c"><polyline points="20 6 9 17 4 12"/></svg>' : ''}
    </div>
    <div class="task-info">
      <span>${escHtml(task.title)}</span>
      <span class="task-tag ${tagClass}">${escHtml(task.category)}</span>
    </div>
    <span class="task-time">${task.time ? escHtml(task.time) : '—'}</span>`;
  todayList.appendChild(item);
  item.style.animation = 'fadeUp 0.4s ease both';
}

function updateTodayTaskInList(task) {
  const item = document.querySelector(`.task-item[data-task-id="${task.id}"]`);
  if (!item) return;
  item.classList.toggle('done', task.done);
  const check = item.querySelector(`[data-task-check="${task.id}"]`);
  if (check) {
    check.classList.toggle('done', task.done);
    check.innerHTML = task.done ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" style="width:10px;height:10px;color:var(--bg-base)"><polyline points="20 6 9 17 4 12"/></svg>' : '';
  }
}

function updateTodayTaskCount() {
  const done = state.tasks.filter(t => t.done).length;
  const total = state.tasks.length;
  const pill = document.getElementById('today-task-count');
  if (pill) pill.textContent = done + ' / ' + total;
}

function addTaskPostCard(task) {
  const grid = document.getElementById('tasks-post-grid');
  const empty = document.getElementById('tasks-empty-state');
  if (empty) empty.remove();

  const tagMap = { Work: 'work', Design: 'design', Learning: 'learning', Wellness: 'wellness', Personal: 'work' };
  const tagClass = tagMap[task.category] || 'work';
  const prioClass = { High: 'priority-high', Medium: 'priority-med', Low: 'priority-low' }[task.priority] || 'priority-med';

  const card = document.createElement('div');
  card.className = `post-card ${prioClass}`;
  card.id = `task-card-${task.id}`;
  card.innerHTML = `
    <div class="pc-header">
      <div class="pc-check ${task.done ? 'done' : ''}" data-task-check="${task.id}">
        ${task.done ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>' : ''}
      </div>
      <div class="pc-title-area">
        <div class="pc-title">${escHtml(task.title)}</div>
        ${task.due ? `<div class="pc-subtitle">Due ${formatDate(task.due)}</div>` : ''}
      </div>
      <div class="pc-actions">
        <button class="pc-action-btn" onclick="openViewModal('task',${task.id})" title="View/Edit"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg></button>
        <button class="pc-action-btn delete" onclick="deleteItem('task',${task.id})" title="Delete"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg></button>
      </div>
    </div>
    <div class="pc-tags">
      <span class="task-tag ${tagClass}">${escHtml(task.category)}</span>
      <span class="task-tag" style="background:rgba(255,255,255,0.06);color:var(--text-muted)">${task.priority}</span>
    </div>
    ${task.notes ? `<div class="pc-meta-item" style="font-size:12px;color:var(--text-muted);margin-bottom:8px">${escHtml(task.notes.substring(0,80))}${task.notes.length>80?'…':''}</div>` : ''}
    <div class="pc-timer-info">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" style="width:14px;height:14px;color:var(--teal)"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
      <span class="pti-label">Focus time logged</span>
      <span class="pti-val" id="task-timer-${task.id}">${formatSeconds(task.focusSeconds)}</span>
    </div>`;
  grid.appendChild(card);
  card.style.animation = 'fadeUp 0.4s ease both';
}

function updateTaskPostCard(taskId) {
  const task = state.tasks.find(t => t.id === taskId);
  if (!task) return;
  const card = document.getElementById(`task-card-${taskId}`);
  if (!card) return;
  card.classList.toggle('done-card', task.done);

  // Update check
  const check = card.querySelector(`[data-task-check="${taskId}"]`);
  if (check) {
    check.classList.toggle('done', task.done);
    check.innerHTML = task.done ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"/></svg>' : '';
  }

  // Update timer
  const timerEl = document.getElementById(`task-timer-${taskId}`);
  if (timerEl) timerEl.textContent = formatSeconds(task.focusSeconds || 0);
}

function addHabitPostCard(habit) {
  const grid = document.getElementById('habits-post-grid');
  const empty = document.getElementById('habits-empty-state');
  if (empty) empty.remove();

  const card = document.createElement('div');
  card.className = 'post-card habit-card-post';
  card.id = `habit-card-${habit.id}`;
  const days = ['M','T','W','T','F','S','S'];
  card.innerHTML = `
    <div class="pc-header">
      <div style="font-size:28px;flex-shrink:0">${habit.emoji}</div>
      <div class="pc-title-area">
        <div class="pc-title">${escHtml(habit.name)}</div>
        <div class="pc-subtitle">🔥 ${habit.streak} day streak · ${habit.freq}</div>
      </div>
      <div class="pc-actions">
        <button class="pc-action-btn" onclick="openViewModal('habit',${habit.id})" title="View/Edit"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg></button>
        <button class="pc-action-btn delete" onclick="deleteItem('habit',${habit.id})" title="Delete"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg></button>
      </div>
    </div>
    <div class="pc-habit-days" id="habit-days-${habit.id}">
      ${days.map((d,i) => `<div class="pc-habit-day ${habit.days[i] ? 'done':''}" data-habit="${habit.id}" data-day="${i}" onclick="toggleHabitDay(${habit.id},${i})" title="${d}"></div>`).join('')}
    </div>`;
  grid.appendChild(card);
  card.style.animation = 'fadeUp 0.4s ease both';
}

function toggleHabitDay(habitId, dayIndex) {
  const habit = state.habits.find(h => h.id === habitId);
  if (!habit) return;
  habit.days[dayIndex] = !habit.days[dayIndex];
  const dayEl = document.querySelector(`[data-habit="${habitId}"][data-day="${dayIndex}"]`);
  if (dayEl) dayEl.classList.toggle('done', habit.days[dayIndex]);
  // Update streak
  const streak = habit.days.filter(Boolean).length;
  habit.streak = streak;
  const card = document.getElementById(`habit-card-${habitId}`);
  if (card) {
    const sub = card.querySelector('.pc-subtitle');
    if (sub) sub.textContent = `🔥 ${streak} day streak · ${habit.freq}`;
  }
}

function addGoalPostCard(goal) {
  const grid = document.getElementById('goals-post-grid');
  const empty = document.getElementById('goals-empty-state');
  if (empty) empty.remove();

  const card = document.createElement('div');
  card.className = 'post-card goal-card-post';
  card.id = `goal-card-${goal.id}`;
  card.innerHTML = `
    <div class="pc-header">
      <div style="font-size:28px;flex-shrink:0">🎯</div>
      <div class="pc-title-area">
        <div class="pc-title">${escHtml(goal.title)}</div>
        <div class="pc-subtitle">${escHtml(goal.category)}${goal.due ? ' · Due ' + formatDate(goal.due) : ''}</div>
      </div>
      <div class="pc-actions">
        <button class="pc-action-btn" onclick="openViewModal('goal',${goal.id})" title="View/Edit"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg></button>
        <button class="pc-action-btn delete" onclick="deleteItem('goal',${goal.id})" title="Delete"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg></button>
      </div>
    </div>
    <div class="pc-goal-progress">
      <div class="pc-goal-bar"><div class="pc-goal-bar-fill" id="goal-bar-${goal.id}" style="width:${goal.progress}%"></div></div>
      <div class="pc-goal-pct" id="goal-pct-${goal.id}">${goal.progress}%</div>
    </div>
    ${goal.milestones && goal.milestones.length ? `<div class="goal-milestones" style="margin-top:10px">${goal.milestones.map(m => `<div class="milestone">${escHtml(m)}</div>`).join('')}</div>` : ''}`;
  grid.appendChild(card);
  card.style.animation = 'fadeUp 0.4s ease both';
}


/* ──────────── DELETE ──────────── */
function deleteItem(type, id) {
  if (!confirm('Delete this item?')) return;
  if (type === 'task') {
    state.tasks = state.tasks.filter(t => t.id !== id);
    const card = document.getElementById(`task-card-${id}`);
    if (card) { card.style.animation = 'fadeOut 0.3s ease'; setTimeout(() => card.remove(), 300); }
    // Remove from today list
    const li = document.querySelector(`.task-item[data-task-id="${id}"]`);
    if (li) li.remove();
    // Remove from focus dropdown
    const opt = document.querySelector(`#focus-task option[value="${id}"]`);
    if (opt) opt.remove();
    // Show empty state if needed
    if (state.tasks.length === 0) showTasksEmptyState();
    updateTodayTaskCount();
    if (state.tasks.length === 0) { const todayList = document.getElementById('today-task-list'); if (todayList) todayList.innerHTML = '<div class="empty-state-inline" id="today-empty"><span>🎯</span><p>No tasks yet — add one to get started!</p></div>'; }
  } else if (type === 'habit') {
    state.habits = state.habits.filter(h => h.id !== id);
    const card = document.getElementById(`habit-card-${id}`);
    if (card) { card.style.animation = 'fadeOut 0.3s ease'; setTimeout(() => card.remove(), 300); }
    if (state.habits.length === 0) showHabitsEmptyState();
  } else if (type === 'goal') {
    state.goals = state.goals.filter(g => g.id !== id);
    const card = document.getElementById(`goal-card-${id}`);
    if (card) { card.style.animation = 'fadeOut 0.3s ease'; setTimeout(() => card.remove(), 300); }
    if (state.goals.length === 0) showGoalsEmptyState();
  }
  updateAnalytics();
  showMiniToast('🗑️ Item deleted');
}

function showTasksEmptyState() {
  const grid = document.getElementById('tasks-post-grid');
  if (grid && !grid.querySelector('.empty-post-state')) {
    grid.innerHTML = '<div class="empty-post-state" id="tasks-empty-state"><div class="eps-icon">📋</div><h3>No tasks yet</h3><p>Add your first task to get started</p><button class="btn-primary" style="width:auto;padding:10px 24px" onclick="showAddModal(\'task\')">Add Task</button></div>';
  }
}
function showHabitsEmptyState() {
  const grid = document.getElementById('habits-post-grid');
  if (grid && !grid.querySelector('.empty-post-state')) {
    grid.innerHTML = '<div class="empty-post-state" id="habits-empty-state"><div class="eps-icon">🌱</div><h3>No habits yet</h3><p>Build consistency by adding your first habit</p><button class="btn-primary" style="width:auto;padding:10px 24px" onclick="showAddModal(\'habit\')">Add Habit</button></div>';
  }
}
function showGoalsEmptyState() {
  const grid = document.getElementById('goals-post-grid');
  if (grid && !grid.querySelector('.empty-post-state')) {
    grid.innerHTML = '<div class="empty-post-state" id="goals-empty-state"><div class="eps-icon">🎯</div><h3>No goals yet</h3><p>Set meaningful goals to drive your focus</p><button class="btn-primary" style="width:auto;padding:10px 24px" onclick="showAddModal(\'goal\')">Add Goal</button></div>';
  }
}


/* ──────────── VIEW / EDIT MODAL ──────────── */
let currentViewType = null;
let currentViewId   = null;
let editMode        = false;

function openViewModal(type, id) {
  currentViewType = type;
  currentViewId   = id;
  editMode        = false;
  const modal = document.getElementById('view-modal');
  const title = document.getElementById('view-modal-title');
  const body  = document.getElementById('view-modal-body');
  const editBtn = document.getElementById('view-edit-btn');

  modal.classList.remove('hidden');

  if (type === 'task') {
    const task = state.tasks.find(t => t.id === id);
    if (!task) return;
    title.textContent = 'Task Details';
    editBtn.style.display = '';
    body.innerHTML = `
      <div class="view-field-group"><label>Task Name</label><div class="view-field-value" id="vf-title">${escHtml(task.title)}</div></div>
      <div style="display:flex;gap:12px">
        <div class="view-field-group" style="flex:1"><label>Category</label><div class="view-field-value" id="vf-cat">${escHtml(task.category)}</div></div>
        <div class="view-field-group" style="flex:1"><label>Priority</label><div class="view-field-value" id="vf-prio">${escHtml(task.priority)}</div></div>
      </div>
      <div style="display:flex;gap:12px">
        <div class="view-field-group" style="flex:1"><label>Due Date</label><div class="view-field-value" id="vf-due">${task.due ? formatDate(task.due) : '—'}</div></div>
        <div class="view-field-group" style="flex:1"><label>Estimated Time</label><div class="view-field-value" id="vf-time">${task.time || '—'}</div></div>
      </div>
      <div class="view-field-group"><label>Notes</label><div class="view-field-value" id="vf-notes" style="color:var(--text-secondary)">${task.notes || '—'}</div></div>
      <div class="view-field-group"><label>Focus Time Logged</label><div class="view-field-value" style="color:var(--teal);font-family:var(--font-display);font-size:18px;font-weight:700">${formatSeconds(task.focusSeconds || 0)}</div></div>
      <div class="view-field-group"><label>Status</label><div class="view-field-value">${task.done ? '✅ Complete' : '⏳ In Progress'}</div></div>`;
  } else if (type === 'habit') {
    const habit = state.habits.find(h => h.id === id);
    if (!habit) return;
    title.textContent = 'Habit Details';
    editBtn.style.display = '';
    body.innerHTML = `
      <div class="view-field-group"><label>Habit Name</label><div class="view-field-value" id="vf-name">${habit.emoji} ${escHtml(habit.name)}</div></div>
      <div class="view-field-group"><label>Frequency</label><div class="view-field-value" id="vf-freq">${habit.freq}</div></div>
      <div class="view-field-group"><label>Current Streak</label><div class="view-field-value" style="color:var(--teal);font-family:var(--font-display);font-size:18px;font-weight:700">🔥 ${habit.streak} days</div></div>
      <div class="view-field-group"><label>This Week</label><div style="display:flex;gap:4px;margin-top:4px">${['M','T','W','T','F','S','S'].map((d,i)=>`<div style="width:32px;height:32px;border-radius:7px;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:600;background:${habit.days[i]?'var(--teal-dim)':'var(--bg-glass)'};border:1px solid ${habit.days[i]?'rgba(77,217,192,0.3)':'var(--border)'};color:${habit.days[i]?'var(--teal)':'var(--text-muted)'}">${d}</div>`).join('')}</div></div>`;
  } else if (type === 'goal') {
    const goal = state.goals.find(g => g.id === id);
    if (!goal) return;
    title.textContent = 'Goal Details';
    editBtn.style.display = '';
    body.innerHTML = `
      <div class="view-field-group"><label>Goal Title</label><div class="view-field-value" id="vf-gtitle">${escHtml(goal.title)}</div></div>
      <div style="display:flex;gap:12px">
        <div class="view-field-group" style="flex:1"><label>Category</label><div class="view-field-value">${escHtml(goal.category)}</div></div>
        <div class="view-field-group" style="flex:1"><label>Target Date</label><div class="view-field-value">${goal.due ? formatDate(goal.due) : '—'}</div></div>
      </div>
      <div class="view-field-group"><label>Motivation</label><div class="view-field-value" style="color:var(--text-secondary)">${goal.why || '—'}</div></div>
      <div class="view-field-group"><label>Progress</label>
        <div style="display:flex;align-items:center;gap:12px;margin-top:4px">
          <div style="flex:1;height:8px;background:var(--bg-glass);border-radius:4px;overflow:hidden"><div style="height:100%;width:${goal.progress}%;background:linear-gradient(90deg,var(--teal),var(--blue-bright));border-radius:4px"></div></div>
          <span style="color:var(--teal);font-weight:700">${goal.progress}%</span>
        </div>
        <div style="display:flex;align-items:center;gap:8px;margin-top:8px">
          <input type="range" min="0" max="100" value="${goal.progress}" style="flex:1" oninput="updateGoalProgressLive(${goal.id},this.value)">
        </div>
      </div>
      ${goal.milestones && goal.milestones.length ? `<div class="view-field-group"><label>Milestones</label><div style="display:flex;flex-direction:column;gap:6px;margin-top:4px">${goal.milestones.map(m => `<div style="padding:7px 12px;background:var(--bg-glass);border:1px solid var(--border);border-radius:8px;font-size:13px">${escHtml(m)}</div>`).join('')}</div></div>` : ''}`;
  }
}

function updateGoalProgressLive(goalId, val) {
  const goal = state.goals.find(g => g.id === goalId);
  if (!goal) return;
  goal.progress = parseInt(val);
  // Update post card
  const bar = document.getElementById(`goal-bar-${goalId}`);
  const pct = document.getElementById(`goal-pct-${goalId}`);
  if (bar) bar.style.width = goal.progress + '%';
  if (pct) pct.textContent = goal.progress + '%';
  // Update view
  const viewProgress = document.querySelector('#view-modal-body .view-field-group:nth-child(4) span');
  if (viewProgress) viewProgress.textContent = goal.progress + '%';
}

function toggleEditMode() {
  editMode = !editMode;
  if (currentViewType === 'task') openTaskEditMode();
  else if (currentViewType === 'habit') openHabitEditMode();
  else if (currentViewType === 'goal') openGoalEditMode();
}

function openTaskEditMode() {
  const task = state.tasks.find(t => t.id === currentViewId);
  if (!task) return;
  const body = document.getElementById('view-modal-body');
  body.innerHTML = `
    <div class="view-field-group"><label>Task Name</label><input type="text" id="edit-title" value="${escAttr(task.title)}"/></div>
    <div style="display:flex;gap:12px">
      <div class="view-field-group" style="flex:1"><label>Category</label><select id="edit-cat">${['Work','Design','Learning','Wellness','Personal'].map(c=>`<option ${c===task.category?'selected':''}>${c}</option>`).join('')}</select></div>
      <div class="view-field-group" style="flex:1"><label>Priority</label><select id="edit-prio">${['High','Medium','Low'].map(p=>`<option ${p===task.priority?'selected':''}>${p}</option>`).join('')}</select></div>
    </div>
    <div style="display:flex;gap:12px">
      <div class="view-field-group" style="flex:1"><label>Due Date</label><input type="date" id="edit-due" value="${task.due||''}"/></div>
      <div class="view-field-group" style="flex:1"><label>Est. Time</label><input type="text" id="edit-time" value="${escAttr(task.time||'')}"/></div>
    </div>
    <div class="view-field-group"><label>Notes</label><textarea id="edit-notes">${escHtml(task.notes||'')}</textarea></div>
    <div class="view-edit-actions">
      <button class="btn-primary" onclick="saveTaskEdit(${task.id})">Save Changes</button>
      <button class="btn-ghost" onclick="openViewModal('task',${task.id})">Cancel</button>
    </div>`;
}

function saveTaskEdit(id) {
  const task = state.tasks.find(t => t.id === id);
  if (!task) return;
  task.title    = document.getElementById('edit-title').value.trim() || task.title;
  task.category = document.getElementById('edit-cat').value;
  task.priority = document.getElementById('edit-prio').value;
  task.due      = document.getElementById('edit-due').value;
  task.time     = document.getElementById('edit-time').value.trim();
  task.notes    = document.getElementById('edit-notes').value.trim();
  // Re-render post card
  const oldCard = document.getElementById(`task-card-${id}`);
  if (oldCard) oldCard.remove();
  addTaskPostCard(task);
  updateTodayTaskInList(task);
  closeViewModal();
  showMiniToast('✏️ Task updated!');
}

function openHabitEditMode() {
  const habit = state.habits.find(h => h.id === currentViewId);
  if (!habit) return;
  const body = document.getElementById('view-modal-body');
  body.innerHTML = `
    <div class="view-field-group"><label>Habit Name</label><input type="text" id="edit-hname" value="${escAttr(habit.name)}"/></div>
    <div class="view-field-group"><label>Frequency</label><select id="edit-hfreq">${['Daily','Weekdays','Weekends','Custom'].map(f=>`<option ${f===habit.freq?'selected':''}>${f}</option>`).join('')}</select></div>
    <div class="view-edit-actions">
      <button class="btn-primary" onclick="saveHabitEdit(${habit.id})">Save Changes</button>
      <button class="btn-ghost" onclick="openViewModal('habit',${habit.id})">Cancel</button>
    </div>`;
}

function saveHabitEdit(id) {
  const habit = state.habits.find(h => h.id === id);
  if (!habit) return;
  habit.name = document.getElementById('edit-hname').value.trim() || habit.name;
  habit.freq = document.getElementById('edit-hfreq').value;
  const oldCard = document.getElementById(`habit-card-${id}`);
  if (oldCard) oldCard.remove();
  addHabitPostCard(habit);
  closeViewModal();
  showMiniToast('✏️ Habit updated!');
}

function openGoalEditMode() {
  const goal = state.goals.find(g => g.id === currentViewId);
  if (!goal) return;
  const body = document.getElementById('view-modal-body');
  body.innerHTML = `
    <div class="view-field-group"><label>Goal Title</label><input type="text" id="edit-gtitle" value="${escAttr(goal.title)}"/></div>
    <div style="display:flex;gap:12px">
      <div class="view-field-group" style="flex:1"><label>Category</label><select id="edit-gcat">${['Career','Health','Learning','Financial','Personal'].map(c=>`<option ${c===goal.category?'selected':''}>${c}</option>`).join('')}</select></div>
      <div class="view-field-group" style="flex:1"><label>Target Date</label><input type="date" id="edit-gdate" value="${goal.due||''}"/></div>
    </div>
    <div class="view-field-group"><label>Motivation</label><textarea id="edit-gwhy">${escHtml(goal.why||'')}</textarea></div>
    <div class="view-field-group"><label>Progress %</label><input type="number" id="edit-gprog" min="0" max="100" value="${goal.progress}"/></div>
    <div class="view-edit-actions">
      <button class="btn-primary" onclick="saveGoalEdit(${goal.id})">Save Changes</button>
      <button class="btn-ghost" onclick="openViewModal('goal',${goal.id})">Cancel</button>
    </div>`;
}

function saveGoalEdit(id) {
  const goal = state.goals.find(g => g.id === id);
  if (!goal) return;
  goal.title    = document.getElementById('edit-gtitle').value.trim() || goal.title;
  goal.category = document.getElementById('edit-gcat').value;
  goal.due      = document.getElementById('edit-gdate').value;
  goal.why      = document.getElementById('edit-gwhy').value.trim();
  goal.progress = parseInt(document.getElementById('edit-gprog').value) || 0;
  const oldCard = document.getElementById(`goal-card-${id}`);
  if (oldCard) oldCard.remove();
  addGoalPostCard(goal);
  closeViewModal();
  showMiniToast('✏️ Goal updated!');
}

function closeViewModal() { document.getElementById('view-modal').classList.add('hidden'); }
function closeViewModalOnOverlay(e) { if (e.target === document.getElementById('view-modal')) closeViewModal(); }


/* ──────────── TASK CHECK CLICK (today list) ──────────── */
document.addEventListener('click', (e) => {
  const check = e.target.closest('[data-task-check]');
  if (!check) return;
  const id = parseInt(check.dataset.taskCheck);
  const task = state.tasks.find(t => t.id === id);
  if (!task) return;
  task.done = !task.done;
  updateTodayTaskInList(task);
  updateTaskPostCard(id);
  updateTodayTaskCount();
  updateAnalytics();
  if (activeTaskId === id) {
    const btn = document.getElementById('att-tick-btn');
    if (btn) btn.classList.toggle('ticked', task.done);
  }
});


/* ──────────── SEGMENT CONTROL ──────────── */
document.querySelectorAll('.seg-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.seg-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    document.querySelectorAll('.seg-panel').forEach(p => {
      p.classList.remove('active');
      p.classList.remove('hidden'); // ensure hidden utility class doesn't block CSS
    });
    const panel = document.getElementById('panel-' + btn.dataset.seg);
    if (panel) panel.classList.add('active');
  });
});


/* ──────────── PROFILE SAVE ──────────── */
function saveProfile() {
  const firstName = (document.getElementById('profile-first-name')?.value || '').trim();
  const lastName  = (document.getElementById('profile-last-name')?.value  || '').trim();
  const email     = (document.getElementById('profile-email')?.value      || '').trim();

  if (!firstName) {
    showMiniToast('⚠️ First name cannot be empty');
    return;
  }

  const fullName = [firstName, lastName].filter(Boolean).join(' ');

  // Update sidebar avatar initial and name
  const userNameEl = document.querySelector('.user-name');
  if (userNameEl) userNameEl.textContent = fullName;

  const userAvatarEl = document.querySelector('.user-avatar');
  if (userAvatarEl) userAvatarEl.textContent = firstName.charAt(0).toUpperCase();

  // Update settings header display
  const settingsNameEl = document.querySelector('.settings-name');
  if (settingsNameEl) settingsNameEl.textContent = fullName;

  const settingsEmailEl = document.querySelector('.settings-email');
  if (settingsEmailEl && email) settingsEmailEl.textContent = email;

  // Update big avatar initial
  const bigAvatarEl = document.querySelector('.big-avatar');
  if (bigAvatarEl) bigAvatarEl.textContent = firstName.charAt(0).toUpperCase();

  showMiniToast('✅ Profile updated!', 'Your changes have been saved.');
}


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


/* ──────────── THEMES — FULL THEME ENGINE ──────────── */
const THEMES = {
  Aurora:  { '--bg-base':'#070f1c','--bg-surface':'#0c1828','--bg-card':'rgba(13,26,46,0.82)','--bg-card-h':'rgba(15,30,54,0.90)','--bg-glass':'rgba(255,255,255,0.04)','--bg-glass-h':'rgba(255,255,255,0.07)','--border':'rgba(77,217,192,0.12)','--border-h':'rgba(77,217,192,0.25)','--teal':'#4dd9c0','--teal-dim':'rgba(77,217,192,0.18)','--teal-glow':'rgba(77,217,192,0.35)','--blue':'#2563a8','--blue-bright':'#4fa8ff','--green':'#34d399','--purple':'#818cf8','--text-primary':'#e8f4f2','--text-secondary':'#7ca0b8','--text-muted':'#3d5a72','--shadow-card':'0 8px 32px rgba(0,0,0,0.4),0 0 0 1px rgba(77,217,192,0.12)','--shadow-glow':'0 0 40px rgba(77,217,192,0.15)', aurora:[[[13,89,77],[24,62,120],[77,217,192],[37,99,168]]] },
  Nebula:  { '--bg-base':'#0d0120','--bg-surface':'#180535','--bg-card':'rgba(28,8,60,0.82)','--bg-card-h':'rgba(38,12,80,0.90)','--bg-glass':'rgba(255,255,255,0.04)','--bg-glass-h':'rgba(255,255,255,0.07)','--border':'rgba(192,132,252,0.15)','--border-h':'rgba(192,132,252,0.3)','--teal':'#c084fc','--teal-dim':'rgba(192,132,252,0.18)','--teal-glow':'rgba(192,132,252,0.35)','--blue':'#7c3aed','--blue-bright':'#a78bfa','--green':'#34d399','--purple':'#818cf8','--text-primary':'#f0e8ff','--text-secondary':'#9c7ec4','--text-muted':'#5c4080','--shadow-card':'0 8px 32px rgba(0,0,0,0.5),0 0 0 1px rgba(192,132,252,0.15)','--shadow-glow':'0 0 40px rgba(192,132,252,0.2)', aurora:[[[80,20,140],[50,10,100],[160,80,220],[100,40,180]]] },
  Ember:   { '--bg-base':'#150500','--bg-surface':'#230a00','--bg-card':'rgba(40,12,0,0.82)','--bg-card-h':'rgba(55,18,0,0.90)','--bg-glass':'rgba(255,255,255,0.04)','--bg-glass-h':'rgba(255,255,255,0.07)','--border':'rgba(251,146,60,0.15)','--border-h':'rgba(251,146,60,0.3)','--teal':'#fb923c','--teal-dim':'rgba(251,146,60,0.15)','--teal-glow':'rgba(251,146,60,0.35)','--blue':'#dc2626','--blue-bright':'#f87171','--green':'#34d399','--purple':'#a78bfa','--text-primary':'#fff0e8','--text-secondary':'#b87a5a','--text-muted':'#7a4a30','--shadow-card':'0 8px 32px rgba(0,0,0,0.5),0 0 0 1px rgba(251,146,60,0.15)','--shadow-glow':'0 0 40px rgba(251,146,60,0.2)', aurora:[[[120,40,10],[180,70,20],[220,100,30],[160,50,15]]] },
  Arctic:  { '--bg-base':'#eaf1ff','--bg-surface':'#d8e8ff','--bg-card':'rgba(220,235,255,0.92)','--bg-card-h':'rgba(210,228,255,0.95)','--bg-glass':'rgba(0,0,0,0.04)','--bg-glass-h':'rgba(0,0,0,0.07)','--border':'rgba(37,99,168,0.15)','--border-h':'rgba(37,99,168,0.35)','--teal':'#2563a8','--teal-dim':'rgba(37,99,168,0.12)','--teal-glow':'rgba(37,99,168,0.25)','--blue':'#1d4ed8','--blue-bright':'#3b82f6','--green':'#16a34a','--purple':'#7c3aed','--text-primary':'#0f1f3a','--text-secondary':'#4a6080','--text-muted':'#8aA0b8','--shadow-card':'0 4px 20px rgba(0,0,0,0.1),0 0 0 1px rgba(37,99,168,0.15)','--shadow-glow':'0 0 30px rgba(37,99,168,0.1)', aurora:[[[180,210,255],[150,190,255],[100,160,255],[130,175,255]]] },
  Forest:  { '--bg-base':'#020f06','--bg-surface':'#041a0b','--bg-card':'rgba(5,25,12,0.85)','--bg-card-h':'rgba(8,36,18,0.92)','--bg-glass':'rgba(255,255,255,0.04)','--bg-glass-h':'rgba(255,255,255,0.07)','--border':'rgba(74,222,128,0.15)','--border-h':'rgba(74,222,128,0.3)','--teal':'#4ade80','--teal-dim':'rgba(74,222,128,0.15)','--teal-glow':'rgba(74,222,128,0.3)','--blue':'#16a34a','--blue-bright':'#86efac','--green':'#34d399','--purple':'#a78bfa','--text-primary':'#e8ffe8','--text-secondary':'#6aaa7a','--text-muted':'#2a5a3a','--shadow-card':'0 8px 32px rgba(0,0,0,0.5),0 0 0 1px rgba(74,222,128,0.15)','--shadow-glow':'0 0 40px rgba(74,222,128,0.15)', aurora:[[[10,80,30],[20,100,45],[50,180,80],[15,60,25]]] },
  Void:    { '--bg-base':'#050505','--bg-surface':'#0f0f0f','--bg-card':'rgba(18,18,18,0.92)','--bg-card-h':'rgba(25,25,28,0.95)','--bg-glass':'rgba(255,255,255,0.04)','--bg-glass-h':'rgba(255,255,255,0.07)','--border':'rgba(226,232,240,0.1)','--border-h':'rgba(226,232,240,0.2)','--teal':'#e2e8f0','--teal-dim':'rgba(226,232,240,0.1)','--teal-glow':'rgba(226,232,240,0.15)','--blue':'#94a3b8','--blue-bright':'#cbd5e1','--green':'#4ade80','--purple':'#a78bfa','--text-primary':'#f8fafc','--text-secondary':'#64748b','--text-muted':'#334155','--shadow-card':'0 8px 32px rgba(0,0,0,0.7),0 0 0 1px rgba(226,232,240,0.1)','--shadow-glow':'0 0 40px rgba(226,232,240,0.05)', aurora:[[[30,30,35],[20,20,25],[50,55,65],[40,40,50]]] },
};

document.addEventListener('click', (e) => {
  const swatch = e.target.closest('.theme-swatch');
  if (!swatch) return;

  document.querySelectorAll('.theme-swatch').forEach(s => s.classList.remove('active'));
  swatch.classList.add('active');

  const themeName = swatch.dataset.theme;
  const theme = THEMES[themeName];
  if (!theme) return;

  const root = document.documentElement;

  // Apply all CSS variables
  Object.entries(theme).forEach(([key, val]) => {
    if (key.startsWith('--')) root.style.setProperty(key, val);
  });

  // Update body background
  document.body.style.background = theme['--bg-base'];

  // Force sidebar background
  const sidebar = document.querySelector('.sidebar');
  if (sidebar) sidebar.style.background = theme['--bg-surface'];

  // Visual pulse feedback
  swatch.style.transform = 'scale(0.93)';
  setTimeout(() => { swatch.style.transform = 'scale(1.04)'; }, 120);
  setTimeout(() => { swatch.style.transform = ''; }, 260);

  showMiniToast(`🎨 ${themeName} theme applied!`);
});


/* ──────────── PREFERENCES — PLANTS & POTS ──────────── */
document.querySelectorAll('.pot-swatch').forEach(swatch => {
  swatch.addEventListener('click', () => {
    document.querySelectorAll('.pot-swatch').forEach(s => s.classList.remove('active'));
    swatch.classList.add('active');
  });
});


/* ──────────── AMBIENT SOUNDS ──────────── */
let audioCtx = null;
const soundNodes = new Map();

const SOUND_CONFIGS = { '🌊': { type:'ocean' }, '🌧': { type:'rain' }, '🔥': { type:'fire' }, '☕': { type:'cafe' }, '🌲': { type:'forest' } };

function getAudioCtx() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}

function createNoiseBuffer(ctx, dur) {
  const buf = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}

function buildSoundChain(ctx, type, vol) {
  const nb = createNoiseBuffer(ctx, 4);
  function makeNoise() { const s = ctx.createBufferSource(); s.buffer = nb; s.loop = true; return s; }
  switch(type) {
    case 'ocean': {
      const src = makeNoise(), f = ctx.createBiquadFilter(), lfo = ctx.createOscillator(), lg = ctx.createGain();
      f.type = 'lowpass'; f.frequency.value = 400; f.Q.value = 0.5;
      lfo.frequency.value = 0.15; lg.gain.value = 250;
      lfo.connect(lg); lg.connect(f.frequency); lfo.start();
      src.connect(f); f.connect(vol); src.start();
      return { source: src, extras: [lfo] };
    }
    case 'rain': {
      const src = makeNoise(), f = ctx.createBiquadFilter(), f2 = ctx.createBiquadFilter();
      f.type = 'bandpass'; f.frequency.value = 2000; f.Q.value = 0.3;
      f2.type = 'highpass'; f2.frequency.value = 800;
      src.connect(f); f.connect(f2); f2.connect(vol); src.start();
      return { source: src, extras: [] };
    }
    case 'fire': {
      const src = makeNoise(), f = ctx.createBiquadFilter(), lfo = ctx.createOscillator(), lg = ctx.createGain();
      f.type = 'lowpass'; f.frequency.value = 300; f.Q.value = 1.5;
      lfo.frequency.value = 0.8; lg.gain.value = 120;
      lfo.connect(lg); lg.connect(f.frequency); lfo.start();
      src.connect(f); f.connect(vol); src.start();
      return { source: src, extras: [lfo] };
    }
    default: {
      const src = makeNoise(), f = ctx.createBiquadFilter();
      f.type = 'bandpass'; f.frequency.value = 1000; f.Q.value = 0.4;
      src.connect(f); f.connect(vol); src.start();
      return { source: src, extras: [] };
    }
  }
}

function toggleSound(el) {
  const emojiEl = el.querySelector('.sound-emoji');
  if (!emojiEl) return;
  const emoji = emojiEl.textContent.trim();
  const volSlider = el.querySelector('.vol-slider');
  const volume = volSlider ? (parseInt(volSlider.value) / 100) * 0.35 : 0.15;

  if (soundNodes.has(emoji)) {
    const { source, gainNode, extras } = soundNodes.get(emoji);
    try {
      const c = getAudioCtx();
      gainNode.gain.setTargetAtTime(0, c.currentTime, 0.3);
      setTimeout(() => {
        try { source.stop(); } catch(e) {}
        extras.forEach(x => { try { x.stop(); } catch(e) {} });
        try { gainNode.disconnect(); } catch(e) {}
      }, 500);
    } catch(err) {}
    soundNodes.delete(emoji);
    el.classList.remove('active');
  } else {
    try {
      const c = getAudioCtx();
      const gainNode = c.createGain();
      gainNode.gain.setValueAtTime(0, c.currentTime);
      gainNode.gain.setTargetAtTime(volume, c.currentTime, 0.6);
      gainNode.connect(c.destination);
      const { source, extras } = buildSoundChain(c, (SOUND_CONFIGS[emoji]||{type:'forest'}).type, gainNode);
      soundNodes.set(emoji, { source, gainNode, extras });
      el.classList.add('active');
    } catch(err) { el.classList.remove('active'); }
  }
}

document.addEventListener('mousedown', (e) => { window._lastSoundEvent = e; }, true);
document.querySelectorAll('.vol-slider').forEach(slider => {
  slider.addEventListener('input', (e) => {
    e.stopPropagation();
    const emoji = slider.closest('.sound-item').querySelector('.sound-emoji').textContent.trim();
    if (soundNodes.has(emoji)) {
      const { gainNode } = soundNodes.get(emoji);
      gainNode.gain.setTargetAtTime((parseInt(slider.value)/100)*0.35, getAudioCtx().currentTime, 0.1);
    }
  });
  slider.addEventListener('click', e => e.stopPropagation());
  slider.addEventListener('mousedown', e => e.stopPropagation());
});


/* ──────────── PREFERENCES STEPPERS ──────────── */
function stepNum(btn, delta) {
  const span = btn.closest('.num-stepper').querySelector('span');
  let val = parseInt(span.textContent) + delta;
  val = Math.max(1, val);
  span.textContent = val;
}


/* ──────────── ANALYTICS ──────────── */
function updateAnalytics() {
  const totalH = Math.floor(state.totalFocusSeconds / 3600);
  const totalM = Math.floor((state.totalFocusSeconds % 3600) / 60);
  const el = document.getElementById('an-total-focus');
  if (el) el.textContent = totalH + 'h ' + totalM + 'm';

  const changeEl = document.getElementById('an-focus-change');
  if (changeEl) changeEl.textContent = state.sessions.length > 0 ? state.sessions.length + ' sessions total' : 'No sessions yet';

  const doneEl = document.getElementById('an-tasks-done');
  if (doneEl) doneEl.textContent = state.tasks.filter(t => t.done).length;

  const streakEl = document.getElementById('an-streak');
  if (streakEl) streakEl.textContent = state.streak;

  const plantsEl = document.getElementById('an-plants');
  if (plantsEl) plantsEl.textContent = document.querySelectorAll('.garden-plant.grown').length;

  updateMiniStats();

  // Update donut center
  const center = document.getElementById('donut-center-val');
  if (center) center.textContent = totalH > 0 ? totalH + 'h' : '0h';
}

function drawFocusChart() {
  const canvas = document.getElementById('focusChartCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  canvas.width = canvas.parentElement.offsetWidth || 700;
  canvas.height = 200;
  const W = canvas.width, H = canvas.height;
  ctx.clearRect(0, 0, W, H);

  // Build data from sessions or show empty state
  const days = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
  let focusData = [0,0,0,0,0,0,0];

  if (state.sessions.length > 0) {
    // Map sessions to days of week
    state.sessions.forEach(s => {
      const d = new Date(s.date).getDay(); // 0=Sun
      const idx = d === 0 ? 6 : d - 1;
      focusData[idx] += Math.round(s.seconds / 60);
    });
  }

  const maxVal = Math.max(...focusData, 60); // min scale of 60 min
  const pad = { left: 40, right: 20, top: 16, bottom: 32 };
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
  const textColor = getComputedStyle(document.documentElement).getPropertyValue('--text-secondary').trim() || 'rgba(124,160,184,0.7)';
  ctx.fillStyle = textColor;
  ctx.font = '10px DM Sans';
  ctx.textAlign = 'right';
  for (let i = 0; i <= 4; i++) {
    const val = Math.round(maxVal - (maxVal / 4) * i);
    const y = pad.top + (chartH / 4) * i;
    ctx.fillText(val + 'm', pad.left - 6, y + 4);
  }

  const tealColor = getComputedStyle(document.documentElement).getPropertyValue('--teal').trim() || '#4dd9c0';
  const blueColor = getComputedStyle(document.documentElement).getPropertyValue('--blue-bright').trim() || '#4fa8ff';

  // Focus area
  const focusGrad = ctx.createLinearGradient(0, pad.top, 0, H - pad.bottom);
  focusGrad.addColorStop(0, tealColor + '80');
  focusGrad.addColorStop(1, tealColor + '10');

  ctx.beginPath();
  ctx.moveTo(pad.left, H - pad.bottom);
  days.forEach((_, i) => {
    const x = pad.left + barW * i + barW / 2;
    const y = pad.top + chartH - (focusData[i] / maxVal) * chartH;
    if (i === 0) ctx.lineTo(x, y);
    else {
      const px = pad.left + barW * (i-1) + barW / 2;
      const py = pad.top + chartH - (focusData[i-1] / maxVal) * chartH;
      const cpx = (px + x) / 2;
      ctx.bezierCurveTo(cpx, py, cpx, y, x, y);
    }
  });
  ctx.lineTo(pad.left + chartW, H - pad.bottom);
  ctx.closePath();
  ctx.fillStyle = focusGrad;
  ctx.fill();

  // Focus line
  ctx.beginPath();
  ctx.strokeStyle = tealColor;
  ctx.lineWidth = 2.5;
  days.forEach((_, i) => {
    const x = pad.left + barW * i + barW / 2;
    const y = pad.top + chartH - (focusData[i] / maxVal) * chartH;
    if (i === 0) ctx.moveTo(x, y);
    else {
      const px = pad.left + barW * (i-1) + barW / 2;
      const py = pad.top + chartH - (focusData[i-1] / maxVal) * chartH;
      const cpx = (px + x) / 2;
      ctx.bezierCurveTo(cpx, py, cpx, y, x, y);
    }
  });
  ctx.stroke();

  // Dots
  days.forEach((_, i) => {
    const x = pad.left + barW * i + barW / 2;
    const y = pad.top + chartH - (focusData[i] / maxVal) * chartH;
    ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2);
    ctx.fillStyle = tealColor; ctx.shadowColor = tealColor; ctx.shadowBlur = 12; ctx.fill(); ctx.shadowBlur = 0;
  });

  // X labels
  ctx.fillStyle = textColor;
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
  const W = canvas.width = 180, H = canvas.height = 180;
  const cx = W/2, cy = H/2, r = 72, inner = 50;
  ctx.clearRect(0, 0, W, H);

  // Build category data from sessions
  const cats = {};
  state.sessions.forEach(s => { cats[s.category] = (cats[s.category]||0) + s.seconds; });
  const entries = Object.entries(cats);

  if (entries.length === 0) {
    // Show empty ring
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI*2);
    ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.fill();
    ctx.beginPath(); ctx.arc(cx, cy, inner, 0, Math.PI*2);
    const bgColor = getComputedStyle(document.documentElement).getPropertyValue('--bg-surface').trim() || '#0c1828';
    ctx.fillStyle = bgColor; ctx.fill();
    return;
  }

  const colors = ['#4dd9c0','#818cf8','#34d399','#f472b6','#fb923c','#4fa8ff'];
  const total = entries.reduce((s,e) => s + e[1], 0);
  let angle = -Math.PI/2;

  entries.forEach(([cat, val], i) => {
    const sweep = (val / total) * Math.PI * 2;
    ctx.beginPath(); ctx.moveTo(cx,cy);
    ctx.arc(cx, cy, r, angle, angle+sweep);
    ctx.closePath();
    ctx.fillStyle = colors[i % colors.length];
    ctx.shadowColor = colors[i % colors.length]; ctx.shadowBlur = 10;
    ctx.fill(); ctx.shadowBlur = 0;
    angle += sweep;
  });

  // Center hole
  ctx.beginPath(); ctx.arc(cx, cy, inner, 0, Math.PI*2);
  const bgColor = getComputedStyle(document.documentElement).getPropertyValue('--bg-surface').trim() || '#0c1828';
  ctx.fillStyle = bgColor; ctx.fill();

  // Update legend
  const legend = document.getElementById('donut-legend');
  if (legend) {
    legend.innerHTML = entries.map(([cat, val], i) => {
      const pct = Math.round((val / total) * 100);
      return `<div class="dl-item"><span class="dl-dot" style="background:${colors[i%colors.length]}"></span>${cat} <b>${pct}%</b></div>`;
    }).join('');
  }
}

function initHeatmap() {
  const grid = document.getElementById('heatmap-grid');
  if (!grid) return;
  grid.innerHTML = '';
  const teal = getComputedStyle(document.documentElement).getPropertyValue('--teal').trim() || '#4dd9c0';
  for (let i = 0; i < 98; i++) {
    const cell = document.createElement('div');
    cell.className = 'hm-cell';
    // Show empty cells initially (light), fill in based on sessions
    cell.style.background = `rgba(127,127,127,0.08)`;
    grid.appendChild(cell);
  }
}


/* ──────────── KEYBOARD SHORTCUTS ──────────── */
document.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT') return;
  if (e.code === 'Space') {
    e.preventDefault();
    if (!document.getElementById('screen-app').classList.contains('hidden')) toggleTimer();
  }
  if (e.code === 'Escape') { closeAddModal(); closeViewModal(); }
  if (e.code === 'KeyN' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); showAddModal(); }
});

window.addEventListener('resize', () => {
  const analyticsPage = document.getElementById('page-analytics');
  if (analyticsPage && !analyticsPage.classList.contains('hidden')) drawFocusChart();
});


/* ──────────── EMOJI PICKER ──────────── */
document.addEventListener('click', (e) => {
  const picker = e.target.closest('.emoji-picker');
  if (picker) {
    const ch = e.target;
    if (ch === picker) return;
    picker.querySelectorAll('.emoji-selected').forEach(el => { el.classList.remove('emoji-selected'); el.style.background=''; el.style.outline=''; });
    ch.classList.add('emoji-selected');
    ch.style.background = 'rgba(77,217,192,0.2)';
    ch.style.outline = '2px solid var(--teal)';
    ch.style.borderRadius = '4px';
  }
});


/* ──────────── HELPERS ──────────── */
function escHtml(str) {
  return String(str||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}
function escAttr(str) {
  return String(str||'').replace(/"/g,'&quot;');
}
function formatDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}
function formatSeconds(secs) {
  if (!secs || secs < 60) return secs ? secs + 's' : '0m';
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  return h > 0 ? h + 'h ' + m + 'm' : m + 'm';
}

// CSS fadeOut keyframe (for delete animation)
const styleSheet = document.createElement('style');
styleSheet.textContent = `@keyframes fadeOut { from { opacity:1; transform:scale(1); } to { opacity:0; transform:scale(0.95); } }`;
document.head.appendChild(styleSheet);

