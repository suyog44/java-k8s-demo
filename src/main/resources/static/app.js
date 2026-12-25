const $ = id => document.getElementById(id);

const CATEGORIES = ['Work', 'Personal', 'Study', 'Health', 'Errands'];
const PRIORITY_RANK = { HIGH: 3, MEDIUM: 2, LOW: 1 };

function todayIsoDate(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function getSampleTasks() {
  return [
    {
      title: 'Prepare weekly progress summary slides',
      notes: 'Include completed milestones, blockers, and next week priorities',
      priority: 'HIGH',
      category: 'Work',
      dueDate: todayIsoDate(0),
      done: false
    },
    {
      title: 'Review system design & SQL practice questions',
      notes: 'Focus on indexing, joins, and caching trade-offs for 45 minutes',
      priority: 'HIGH',
      category: 'Study',
      dueDate: todayIsoDate(1),
      done: false
    },
    {
      title: '30-minute evening run and stretching',
      notes: 'Keep a steady pace and hydrate afterwards',
      priority: 'MEDIUM',
      category: 'Health',
      dueDate: todayIsoDate(0),
      done: false
    },
    {
      title: 'Pick up groceries and weekly essentials',
      notes: 'Fresh vegetables, oats, milk, and almonds',
      priority: 'LOW',
      category: 'Errands',
      dueDate: todayIsoDate(2),
      done: true
    }
  ];
}

const SAMPLE_NOTES = [
  {
    title: 'Top 3 Goals This Week',
    content: '1. Wrap up pending project tasks\n2. Stick to morning deep-focus blocks\n3. Clear inbox before Friday evening',
    color: 'amber',
    pinned: true
  },
  {
    title: 'Book & Article Reading List',
    content: 'Clean Code chapters 4-6, plus Designing Data-Intensive Applications notes.',
    color: 'rose',
    pinned: false
  },
  {
    title: 'Weekend Errands Idea',
    content: 'Organize desk cables, back up laptop files, and plan next week meals.',
    color: 'emerald',
    pinned: false
  }
];

const state = {
  tasks: [],
  notes: [],
  filterStatus: 'all',
  filterCategory: 'ALL',
  filterPriority: 'ALL',
  search: '',
  sortBy: 'newest',
  selectedNoteColor: 'amber',
  timer: {
    mode: 'focus',
    totalSeconds: 25 * 60,
    remainingSeconds: 25 * 60,
    running: false,
    intervalId: null,
    linkedTaskId: null,
    linkedTaskTitle: ''
  }
};

async function api(url, options = {}) {
  const res = await fetch(url, { cache: 'no-store', ...options });
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data && data.message) message = data.message;
    } catch (_) {
      // ignore non-JSON body
    }
    throw new Error(message);
  }
  return res;
}

/* ---------- Date & Theme ---------- */
function initTodayDate() {
  const now = new Date();
  $('today-date').textContent = now.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric'
  });
}

function initTheme() {
  const saved = localStorage.getItem('taskflow-theme') || 'light';
  applyTheme(saved);
}

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem('taskflow-theme', theme);
  const isDark = theme === 'dark';
  $('theme-icon-sun').classList.toggle('hidden', isDark);
  $('theme-icon-moon').classList.toggle('hidden', !isDark);
}

function toggleTheme() {
  const current = document.documentElement.getAttribute('data-theme');
  applyTheme(current === 'dark' ? 'light' : 'dark');
}

/* ---------- Toast Notifications ---------- */
function showToast(message, isError = false) {
  const container = $('toast-container');
  const el = document.createElement('div');
  el.className = `toast${isError ? ' toast-error' : ''}`;
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transition = 'opacity 0.2s ease';
    setTimeout(() => el.remove(), 220);
  }, 2800);
}

/* ---------- Formatting Helpers ---------- */
function formatRelativeTime(isoString) {
  if (!isoString) return 'Just now';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function formatDueBadge(dueDate, isDone) {
  if (!dueDate) return null;
  const today = todayIsoDate(0);
  const tomorrow = todayIsoDate(1);

  if (dueDate === today) {
    return { text: 'Due Today', cls: isDone ? 'badge-due' : 'badge-due-today' };
  }
  if (dueDate === tomorrow) {
    return { text: 'Due Tomorrow', cls: 'badge-due' };
  }
  const parts = dueDate.split('-').map(Number);
  const localDate = new Date(parts[0], parts[1] - 1, parts[2]);
  const shortLabel = localDate.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

  if (dueDate < today && !isDone) {
    return { text: `Overdue · ${shortLabel}`, cls: 'badge-due-overdue' };
  }
  return { text: `Due ${shortLabel}`, cls: 'badge-due' };
}

function priorityLabel(p) {
  if (p === 'HIGH') return 'High';
  if (p === 'LOW') return 'Low';
  return 'Medium';
}

/* ---------- Focus Timer ---------- */
function sessionStorageKey() {
  return `taskflow-sessions-${todayIsoDate(0)}`;
}

function getTodaySessions() {
  return Number(localStorage.getItem(sessionStorageKey()) || '0');
}

function incrementTodaySessions() {
  const next = getTodaySessions() + 1;
  localStorage.setItem(sessionStorageKey(), String(next));
  renderSessionCount();
}

function renderSessionCount() {
  const count = getTodaySessions();
  $('focus-sessions-pill').textContent = `${count} ${count === 1 ? 'session' : 'sessions'}`;
}

function playGentleChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.18);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.55);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.56);
  } catch (_) {
    // ignore if browser blocks audio before interaction
  }
}

function updateTimerUI() {
  const { remainingSeconds, totalSeconds, running, linkedTaskTitle } = state.timer;
  const mins = Math.floor(remainingSeconds / 60);
  const secs = remainingSeconds % 60;
  $('timer-display').textContent = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

  const pct = totalSeconds > 0 ? ((totalSeconds - remainingSeconds) / totalSeconds) * 100 : 0;
  $('timer-progress-bar').style.width = `${Math.min(100, Math.max(0, pct))}%`;

  const startBtn = $('timer-start-btn');
  if (running) {
    startBtn.textContent = 'Pause';
  } else if (remainingSeconds < totalSeconds && remainingSeconds > 0) {
    startBtn.textContent = 'Resume';
  } else {
    startBtn.textContent = state.timer.mode === 'focus' ? 'Start Focus' : 'Start Break';
  }

  const label = $('timer-active-task');
  const clearBtn = $('clear-focus-task-btn');
  if (linkedTaskTitle) {
    label.textContent = `Focusing on: ${linkedTaskTitle}`;
    clearBtn.classList.remove('hidden');
  } else {
    label.textContent = 'Free focus session — click any task timer icon to link';
    clearBtn.classList.add('hidden');
  }
}

function stopTimerInterval() {
  if (state.timer.intervalId) {
    clearInterval(state.timer.intervalId);
    state.timer.intervalId = null;
  }
  state.timer.running = false;
}

function setTimerMode(mode, minutes) {
  stopTimerInterval();
  state.timer.mode = mode;
  state.timer.totalSeconds = minutes * 60;
  state.timer.remainingSeconds = minutes * 60;
  document.querySelectorAll('.mode-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.mode === mode);
  });
  updateTimerUI();
}

function toggleTimer() {
  if (state.timer.running) {
    stopTimerInterval();
    updateTimerUI();
    return;
  }
  if (state.timer.remainingSeconds <= 0) {
    state.timer.remainingSeconds = state.timer.totalSeconds;
  }
  state.timer.running = true;
  updateTimerUI();

  state.timer.intervalId = setInterval(() => {
    state.timer.remainingSeconds -= 1;
    if (state.timer.remainingSeconds <= 0) {
      state.timer.remainingSeconds = 0;
      stopTimerInterval();
      playGentleChime();
      if (state.timer.mode === 'focus') {
        incrementTodaySessions();
        showToast('Focus session complete! Great work.');
      } else {
        showToast('Break finished — ready to focus again.');
      }
    }
    updateTimerUI();
  }, 1000);
}

function resetTimer() {
  stopTimerInterval();
  state.timer.remainingSeconds = state.timer.totalSeconds;
  updateTimerUI();
}

function focusOnTask(task) {
  state.timer.linkedTaskId = task.id;
  state.timer.linkedTaskTitle = task.title;
  if (state.timer.mode !== 'focus') {
    setTimerMode('focus', 25);
  }
  updateTimerUI();
  renderTaskList();
  showToast(`Linked "${task.title}" to Focus Timer`);
}

function clearLinkedTask() {
  state.timer.linkedTaskId = null;
  state.timer.linkedTaskTitle = '';
  updateTimerUI();
  renderTaskList();
}

/* ---------- Tasks CRUD ---------- */
async function loadTasks() {
  try {
    const res = await api('/api/tasks');
    state.tasks = await res.json();
    if (state.timer.linkedTaskId) {
      const stillExists = state.tasks.find(t => t.id === state.timer.linkedTaskId);
      if (stillExists) {
        state.timer.linkedTaskTitle = stillExists.title;
      } else {
        state.timer.linkedTaskId = null;
        state.timer.linkedTaskTitle = '';
      }
      updateTimerUI();
    }
    renderAll();
  } catch (err) {
    showToast(`Failed to load tasks: ${err.message}`, true);
  }
}

async function createTask(e) {
  e.preventDefault();
  const titleInput = $('task-title');
  const notesInput = $('task-notes');
  const dueInput = $('task-due-date');
  const title = titleInput.value.trim();
  if (!title) return;

  const btn = $('add-task-btn');
  btn.disabled = true;
  try {
    await api('/api/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title,
        notes: notesInput.value.trim(),
        priority: $('task-priority').value,
        category: $('task-category').value,
        dueDate: dueInput.value || ''
      })
    });
    titleInput.value = '';
    notesInput.value = '';
    dueInput.value = '';
    await loadTasks();
    showToast('Task added');
  } catch (err) {
    showToast(err.message, true);
  } finally {
    btn.disabled = false;
  }
}

async function toggleTask(id) {
  try {
    await api(`/api/tasks/${id}/toggle`, { method: 'PUT' });
    await loadTasks();
  } catch (err) {
    showToast(`Could not update task: ${err.message}`, true);
  }
}

async function deleteTask(id) {
  try {
    await api(`/api/tasks/${id}`, { method: 'DELETE' });
    await loadTasks();
    showToast('Task deleted');
  } catch (err) {
    showToast(`Could not delete task: ${err.message}`, true);
  }
}

async function clearCompletedTasks() {
  try {
    const res = await api('/api/tasks/completed', { method: 'DELETE' });
    const data = await res.json();
    await loadTasks();
    showToast(`Cleared ${data.deleted ?? 0} completed task(s)`);
  } catch (err) {
    showToast(`Could not clear completed tasks: ${err.message}`, true);
  }
}

/* ---------- Quick Notes CRUD ---------- */
async function loadNotes() {
  try {
    const res = await api('/api/notes');
    state.notes = await res.json();
    renderNotes();
    renderStats();
  } catch (err) {
    showToast(`Failed to load quick notes: ${err.message}`, true);
  }
}

function toggleNoteComposer(forceOpen = null) {
  const form = $('note-form');
  const shouldShow = forceOpen !== null ? forceOpen : form.classList.contains('hidden');
  form.classList.toggle('hidden', !shouldShow);
  if (shouldShow) {
    $('note-title').focus();
  }
}

function selectNoteColor(color) {
  state.selectedNoteColor = color;
  document.querySelectorAll('.color-dot').forEach(dot => {
    dot.classList.toggle('active', dot.dataset.color === color);
  });
}

async function createNote(e) {
  e.preventDefault();
  const titleEl = $('note-title');
  const contentEl = $('note-content');
  const title = titleEl.value.trim();
  if (!title) return;

  const btn = $('save-note-btn');
  btn.disabled = true;
  try {
    await api('/api/notes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title,
        content: contentEl.value.trim(),
        color: state.selectedNoteColor,
        pinned: false
      })
    });
    titleEl.value = '';
    contentEl.value = '';
    toggleNoteComposer(false);
    await loadNotes();
    showToast('Quick note saved');
  } catch (err) {
    showToast(err.message, true);
  } finally {
    btn.disabled = false;
  }
}

async function togglePinNote(id) {
  try {
    await api(`/api/notes/${id}/pin`, { method: 'PUT' });
    await loadNotes();
  } catch (err) {
    showToast(`Could not pin note: ${err.message}`, true);
  }
}

async function deleteNote(id) {
  try {
    await api(`/api/notes/${id}`, { method: 'DELETE' });
    await loadNotes();
    showToast('Note deleted');
  } catch (err) {
    showToast(`Could not delete note: ${err.message}`, true);
  }
}

async function convertNoteToTask(note) {
  try {
    await api('/api/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: note.title,
        notes: (note.content || '').slice(0, 500),
        priority: 'MEDIUM',
        category: 'Personal',
        dueDate: todayIsoDate(0)
      })
    });
    await loadTasks();
    showToast(`Added "${note.title}" to your task list`);
  } catch (err) {
    showToast(`Could not convert note: ${err.message}`, true);
  }
}

/* ---------- Seed Sample Data ---------- */
async function seedDemoData() {
  const btn = $('seed-demo-btn');
  btn.disabled = true;
  try {
    for (const sampleTask of getSampleTasks()) {
      await api('/api/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(sampleTask)
      });
    }
    if (state.notes.length === 0) {
      for (const sampleNote of SAMPLE_NOTES) {
        await api('/api/notes', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(sampleNote)
        });
      }
    }
    await Promise.all([loadTasks(), loadNotes()]);
    showToast('Sample tasks and notes loaded');
  } catch (err) {
    showToast(`Could not load sample data: ${err.message}`, true);
  } finally {
    btn.disabled = false;
  }
}

/* ---------- Edit Task Modal ---------- */
function openEditModal(task) {
  $('edit-id').value = task.id;
  $('edit-title').value = task.title || '';
  $('edit-notes').value = task.notes || '';
  $('edit-priority').value = task.priority || 'MEDIUM';
  $('edit-category').value = CATEGORIES.includes(task.category) ? task.category : 'Work';
  $('edit-due-date').value = task.dueDate || '';
  $('edit-done').checked = Boolean(task.done);
  $('edit-modal').classList.remove('hidden');
  $('edit-title').focus();
}

function closeEditModal() {
  $('edit-modal').classList.add('hidden');
}

async function saveEditTask(e) {
  e.preventDefault();
  const id = $('edit-id').value;
  const title = $('edit-title').value.trim();
  if (!title) return;

  try {
    await api(`/api/tasks/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title,
        notes: $('edit-notes').value.trim(),
        priority: $('edit-priority').value,
        category: $('edit-category').value,
        dueDate: $('edit-due-date').value || '',
        done: $('edit-done').checked
      })
    });
    closeEditModal();
    await loadTasks();
    showToast('Task updated');
  } catch (err) {
    showToast(err.message, true);
  }
}

/* ---------- Edit Note Modal ---------- */
function openEditNoteModal(note) {
  $('edit-note-id').value = note.id;
  $('edit-note-title').value = note.title || '';
  $('edit-note-content').value = note.content || '';
  $('edit-note-color').value = note.color || 'amber';
  $('edit-note-pinned').checked = Boolean(note.pinned);
  $('edit-note-modal').classList.remove('hidden');
  $('edit-note-title').focus();
}

function closeEditNoteModal() {
  $('edit-note-modal').classList.add('hidden');
}

async function saveEditNote(e) {
  e.preventDefault();
  const id = $('edit-note-id').value;
  const title = $('edit-note-title').value.trim();
  if (!title) return;

  try {
    await api(`/api/notes/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title,
        content: $('edit-note-content').value.trim(),
        color: $('edit-note-color').value,
        pinned: $('edit-note-pinned').checked
      })
    });
    closeEditNoteModal();
    await loadNotes();
    showToast('Note updated');
  } catch (err) {
    showToast(err.message, true);
  }
}

/* ---------- Filtering, Sorting & Rendering ---------- */
function getFilteredTasks() {
  const query = state.search.trim().toLowerCase();
  const today = todayIsoDate(0);

  const filtered = state.tasks.filter(task => {
    if (state.filterStatus === 'pending' && task.done) return false;
    if (state.filterStatus === 'completed' && !task.done) return false;
    if (state.filterStatus === 'today' && (task.done || task.dueDate !== today)) return false;
    if (state.filterCategory !== 'ALL' && (task.category || 'Work') !== state.filterCategory) return false;
    if (state.filterPriority !== 'ALL' && (task.priority || 'MEDIUM') !== state.filterPriority) return false;
    if (query) {
      const hay = `${task.title || ''} ${task.notes || ''} ${task.category || ''}`.toLowerCase();
      if (!hay.includes(query)) return false;
    }
    return true;
  });

  filtered.sort((a, b) => {
    if (state.sortBy === 'oldest') return (a.id || 0) - (b.id || 0);
    if (state.sortBy === 'due') {
      const da = a.dueDate || '9999-12-31';
      const db = b.dueDate || '9999-12-31';
      return da !== db ? da.localeCompare(db) : (b.id || 0) - (a.id || 0);
    }
    if (state.sortBy === 'priority') {
      const diff = (PRIORITY_RANK[b.priority] || 2) - (PRIORITY_RANK[a.priority] || 2);
      return diff !== 0 ? diff : (b.id || 0) - (a.id || 0);
    }
    if (state.sortBy === 'alpha') {
      return (a.title || '').localeCompare(b.title || '');
    }
    return (b.id || 0) - (a.id || 0);
  });

  return filtered;
}

function renderAll() {
  renderStats();
  renderTaskList();
  renderBreakdowns();
}

function renderStats() {
  const today = todayIsoDate(0);
  const total = state.tasks.length;
  const completed = state.tasks.filter(t => t.done).length;
  const pending = total - completed;
  const dueToday = state.tasks.filter(t => !t.done && t.dueDate === today).length;
  const rate = total === 0 ? 0 : Math.round((completed / total) * 100);
  const highPending = state.tasks.filter(t => !t.done && t.priority === 'HIGH').length;
  const mediumPending = state.tasks.filter(t => !t.done && (t.priority === 'MEDIUM' || !t.priority)).length;
  const lowPending = state.tasks.filter(t => !t.done && t.priority === 'LOW').length;

  $('stat-total').textContent = total;
  $('stat-due-today').textContent = dueToday;
  $('stat-pending').textContent = pending;
  $('stat-completed').textContent = completed;
  $('stat-notes-count').textContent = state.notes.length;
  $('stat-rate').textContent = `${rate}%`;
  $('stat-progress-bar').style.width = `${rate}%`;
  $('stat-high-pending').textContent = highPending;

  $('tab-count-all').textContent = total;
  $('tab-count-pending').textContent = pending;
  $('tab-count-today').textContent = dueToday;
  $('tab-count-completed').textContent = completed;

  $('pending-high-count').textContent = highPending;
  $('pending-medium-count').textContent = mediumPending;
  $('pending-low-count').textContent = lowPending;

  $('clear-completed-btn').classList.toggle('hidden', completed === 0);
}

function renderTaskList() {
  const listEl = $('task-list');
  const emptyEl = $('empty-state');
  const visible = getFilteredTasks();

  if (visible.length === 0) {
    listEl.replaceChildren();
    emptyEl.classList.remove('hidden');

    const hasTasks = state.tasks.length > 0;
    $('empty-title').textContent = hasTasks ? 'No matching tasks' : 'No tasks yet';
    $('empty-desc').textContent = hasTasks
      ? 'Try clearing your search or adjusting the active tabs and filters.'
      : 'Create your first task above, or load sample tasks and quick notes to explore the workspace.';
    $('empty-seed-btn').classList.toggle('hidden', hasTasks);
    $('reset-filters-btn').classList.toggle('hidden', !hasTasks);
    return;
  }

  emptyEl.classList.add('hidden');

  const items = visible.map(task => {
    const priority = task.priority || 'MEDIUM';
    const category = task.category || 'Work';
    const isFocusing = state.timer.linkedTaskId === task.id;

    const li = document.createElement('li');
    li.className = `task-item priority-${priority}${task.done ? ' is-done' : ''}${isFocusing ? ' is-focusing' : ''}`;

    const checkBtn = document.createElement('button');
    checkBtn.type = 'button';
    checkBtn.className = 'check-btn';
    checkBtn.setAttribute('aria-label', task.done ? 'Mark as pending' : 'Mark as completed');
    checkBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>';
    checkBtn.onclick = () => toggleTask(task.id);

    const body = document.createElement('div');
    body.className = 'task-body';

    const titleEl = document.createElement('p');
    titleEl.className = 'task-title';
    titleEl.textContent = task.title;
    titleEl.onclick = () => toggleTask(task.id);
    body.appendChild(titleEl);

    if (task.notes && task.notes.trim()) {
      const notesEl = document.createElement('p');
      notesEl.className = 'task-notes';
      notesEl.textContent = task.notes;
      body.appendChild(notesEl);
    }

    const meta = document.createElement('div');
    meta.className = 'task-meta';

    const pBadge = document.createElement('span');
    pBadge.className = `badge badge-${priority}`;
    pBadge.textContent = priorityLabel(priority);

    const cBadge = document.createElement('span');
    cBadge.className = 'badge badge-category';
    cBadge.textContent = category;

    meta.append(pBadge, cBadge);

    const dueInfo = formatDueBadge(task.dueDate, task.done);
    if (dueInfo) {
      const dBadge = document.createElement('span');
      dBadge.className = `badge ${dueInfo.cls}`;
      dBadge.textContent = dueInfo.text;
      meta.appendChild(dBadge);
    }

    const timeEl = document.createElement('span');
    timeEl.className = 'task-time';
    timeEl.textContent = formatRelativeTime(task.createdAt);
    meta.appendChild(timeEl);

    body.appendChild(meta);

    const actions = document.createElement('div');
    actions.className = 'task-actions';

    if (!task.done) {
      const focusBtn = document.createElement('button');
      focusBtn.type = 'button';
      focusBtn.className = `action-btn${isFocusing ? ' focus-active' : ''}`;
      focusBtn.title = 'Focus on this task';
      focusBtn.setAttribute('aria-label', 'Focus on this task');
      focusBtn.innerHTML = '<svg class="icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';
      focusBtn.onclick = () => focusOnTask(task);
      actions.appendChild(focusBtn);
    }

    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'action-btn';
    editBtn.title = 'Edit task';
    editBtn.setAttribute('aria-label', 'Edit task');
    editBtn.innerHTML = '<svg class="icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>';
    editBtn.onclick = () => openEditModal(task);

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'action-btn delete-btn';
    delBtn.title = 'Delete task';
    delBtn.setAttribute('aria-label', 'Delete task');
    delBtn.innerHTML = '<svg class="icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>';
    delBtn.onclick = () => deleteTask(task.id);

    actions.append(editBtn, delBtn);
    li.append(checkBtn, body, actions);
    return li;
  });

  listEl.replaceChildren(...items);
}

function renderNotes() {
  const listEl = $('notes-list');
  const emptyEl = $('notes-empty');

  if (state.notes.length === 0) {
    listEl.replaceChildren();
    emptyEl.classList.remove('hidden');
    return;
  }

  emptyEl.classList.add('hidden');

  const items = state.notes.map(note => {
    const color = note.color || 'amber';
    const li = document.createElement('li');
    li.className = `note-item note-color-${color}`;

    const head = document.createElement('div');
    head.className = 'note-head';

    const title = document.createElement('h3');
    title.className = 'note-title';
    title.textContent = note.title;

    const actions = document.createElement('div');
    actions.className = 'note-actions';

    const pinBtn = document.createElement('button');
    pinBtn.type = 'button';
    pinBtn.className = `note-icon-btn${note.pinned ? ' pinned' : ''}`;
    pinBtn.title = note.pinned ? 'Unpin note' : 'Pin note to top';
    pinBtn.setAttribute('aria-label', note.pinned ? 'Unpin note' : 'Pin note');
    pinBtn.innerHTML = '<svg class="icon-xs" viewBox="0 0 24 24" fill="' + (note.pinned ? 'currentColor' : 'none') + '" stroke="currentColor" stroke-width="2"><path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/></svg>';
    pinBtn.onclick = () => togglePinNote(note.id);

    const toTaskBtn = document.createElement('button');
    toTaskBtn.type = 'button';
    toTaskBtn.className = 'note-icon-btn';
    toTaskBtn.title = 'Turn into a Task';
    toTaskBtn.setAttribute('aria-label', 'Turn note into a task');
    toTaskBtn.innerHTML = '<svg class="icon-xs" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>';
    toTaskBtn.onclick = () => convertNoteToTask(note);

    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'note-icon-btn';
    editBtn.title = 'Edit note';
    editBtn.setAttribute('aria-label', 'Edit note');
    editBtn.innerHTML = '<svg class="icon-xs" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>';
    editBtn.onclick = () => openEditNoteModal(note);

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'note-icon-btn del';
    delBtn.title = 'Delete note';
    delBtn.setAttribute('aria-label', 'Delete note');
    delBtn.innerHTML = '<svg class="icon-xs" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg>';
    delBtn.onclick = () => deleteNote(note.id);

    actions.append(pinBtn, toTaskBtn, editBtn, delBtn);
    head.append(title, actions);
    li.appendChild(head);

    if (note.content && note.content.trim()) {
      const content = document.createElement('p');
      content.className = 'note-content';
      content.textContent = note.content;
      li.appendChild(content);
    }

    const foot = document.createElement('div');
    foot.className = 'note-foot';
    const time = document.createElement('span');
    time.className = 'note-meta-time';
    time.textContent = (note.pinned ? 'Pinned · ' : '') + formatRelativeTime(note.createdAt);
    foot.appendChild(time);
    li.appendChild(foot);

    return li;
  });

  listEl.replaceChildren(...items);
}

function renderBreakdowns() {
  const container = $('category-breakdown');
  const total = state.tasks.length;
  const counts = {};
  CATEGORIES.forEach(c => { counts[c] = 0; });

  state.tasks.forEach(t => {
    const cat = t.category || 'Work';
    counts[cat] = (counts[cat] || 0) + 1;
  });

  const nodes = Object.entries(counts).map(([name, count]) => {
    const pct = total === 0 ? 0 : Math.round((count / total) * 100);
    const wrap = document.createElement('div');
    wrap.className = 'breakdown-item';

    const row = document.createElement('div');
    row.className = 'breakdown-row';

    const label = document.createElement('span');
    label.className = 'breakdown-name';
    label.textContent = name;

    const val = document.createElement('span');
    val.className = 'breakdown-count';
    val.textContent = `${count} (${pct}%)`;

    row.append(label, val);

    const track = document.createElement('div');
    track.className = 'breakdown-track';

    const fill = document.createElement('div');
    fill.className = 'breakdown-fill';
    fill.style.width = `${pct}%`;

    track.appendChild(fill);
    wrap.append(row, track);
    return wrap;
  });

  container.replaceChildren(...nodes);
}

function resetFilters() {
  state.filterStatus = 'all';
  state.filterCategory = 'ALL';
  state.filterPriority = 'ALL';
  state.search = '';
  $('search-input').value = '';
  $('filter-category').value = 'ALL';
  $('filter-priority').value = 'ALL';
  document.querySelectorAll('.tab').forEach(btn => {
    const isAll = btn.dataset.filter === 'all';
    btn.classList.toggle('active', isAll);
    btn.setAttribute('aria-selected', String(isAll));
  });
  renderTaskList();
}

/* ---------- Event Bindings ---------- */
function bindEvents() {
  $('theme-toggle').onclick = toggleTheme;
  $('create-form').onsubmit = createTask;
  $('seed-demo-btn').onclick = seedDemoData;
  $('empty-seed-btn').onclick = seedDemoData;
  $('reset-filters-btn').onclick = resetFilters;
  $('clear-completed-btn').onclick = clearCompletedTasks;

  // Task Tabs & Filters
  document.querySelectorAll('.tab').forEach(btn => {
    btn.onclick = () => {
      state.filterStatus = btn.dataset.filter;
      document.querySelectorAll('.tab').forEach(b => {
        const active = b === btn;
        b.classList.toggle('active', active);
        b.setAttribute('aria-selected', String(active));
      });
      renderTaskList();
    };
  });

  $('search-input').oninput = e => {
    state.search = e.target.value;
    renderTaskList();
  };

  $('filter-category').onchange = e => {
    state.filterCategory = e.target.value;
    renderTaskList();
  };

  $('filter-priority').onchange = e => {
    state.filterPriority = e.target.value;
    renderTaskList();
  };

  $('sort-by').onchange = e => {
    state.sortBy = e.target.value;
    renderTaskList();
  };

  // Focus Timer
  document.querySelectorAll('.mode-btn').forEach(btn => {
    btn.onclick = () => setTimerMode(btn.dataset.mode, Number(btn.dataset.minutes));
  });
  $('timer-start-btn').onclick = toggleTimer;
  $('timer-reset-btn').onclick = resetTimer;
  $('clear-focus-task-btn').onclick = clearLinkedTask;

  // Quick Notes
  $('toggle-note-form-btn').onclick = () => toggleNoteComposer();
  $('cancel-note-btn').onclick = () => toggleNoteComposer(false);
  $('note-form').onsubmit = createNote;
  document.querySelectorAll('.color-dot').forEach(dot => {
    dot.onclick = () => selectNoteColor(dot.dataset.color);
  });

  // Edit Task Modal
  $('edit-form').onsubmit = saveEditTask;
  $('close-modal-btn').onclick = closeEditModal;
  $('cancel-edit-btn').onclick = closeEditModal;
  $('edit-modal').onclick = e => {
    if (e.target === $('edit-modal')) closeEditModal();
  };

  // Edit Note Modal
  $('edit-note-form').onsubmit = saveEditNote;
  $('close-note-modal-btn').onclick = closeEditNoteModal;
  $('cancel-edit-note-btn').onclick = closeEditNoteModal;
  $('edit-note-modal').onclick = e => {
    if (e.target === $('edit-note-modal')) closeEditNoteModal();
  };

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      if (!$('edit-modal').classList.contains('hidden')) closeEditModal();
      if (!$('edit-note-modal').classList.contains('hidden')) closeEditNoteModal();
    }
  });
}

/* ---------- Boot ---------- */
initTodayDate();
initTheme();
renderSessionCount();
updateTimerUI();
bindEvents();
loadTasks();
loadNotes();
