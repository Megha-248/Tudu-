/* ═══════════════════════════════════════════════════
   NotaLux — stickynotes.js
   Full sticky notes page with task management
═══════════════════════════════════════════════════ */

(function () {
  'use strict';

  const API = '';
  const token = localStorage.getItem('notalux_token');
  const userRaw = localStorage.getItem('notalux_user');

  if (!token) { window.location.href = 'login.html'; return; }
  const currentUser = userRaw ? JSON.parse(userRaw) : {};

  function authHeaders() {
    return { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` };
  }

  function escHtml(str) {
    if (!str) return '';
    return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  }

  function formatDate(dateStr) {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    return d.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  }

  function isOverdue(dateStr) {
    if (!dateStr) return false;
    return new Date(dateStr) < new Date();
  }

  const COLOR_MAP = {
    yellow: '#FFF3B0', pink: '#F6D6D8', green: '#C8DFC6',
    blue: '#C6D9F0', purple: '#DDD0F0', orange: '#FFD9B0',
  };

  /* ─── USER INFO ─── */
  function populateUser() {
    const name = currentUser.name || 'User';
    const initial = name.charAt(0).toUpperCase();
    const sn = document.getElementById('sidebar-username');
    const se = document.getElementById('sidebar-email');
    const ua = document.getElementById('user-avatar');
    const ta = document.getElementById('topbar-avatar');
    if (sn) sn.textContent = name;
    if (se) se.textContent = currentUser.email || '';
    if (ua) ua.textContent = initial;
    if (ta) ta.textContent = initial;
  }

  /* ─── SIDEBAR ─── */
  const sidebar = document.getElementById('sidebar');
  const menuToggle = document.getElementById('menu-toggle');
  const sidebarClose = document.getElementById('sidebar-close');
  if (menuToggle) menuToggle.addEventListener('click', () => sidebar.classList.add('open'));
  if (sidebarClose) sidebarClose.addEventListener('click', () => sidebar.classList.remove('open'));
  document.addEventListener('click', function (e) {
    if (sidebar && sidebar.classList.contains('open') && !sidebar.contains(e.target) && !menuToggle.contains(e.target)) {
      sidebar.classList.remove('open');
    }
  });

  /* ─── LOGOUT ─── */
  const logoutBtn = document.getElementById('logout-btn');
  if (logoutBtn) logoutBtn.addEventListener('click', function () {
    localStorage.removeItem('notalux_token');
    localStorage.removeItem('notalux_user');
    window.location.href = 'login.html';
  });

  /* ─── DATA ─── */
  let allNotes = [];
  let allTasks = [];
  let currentNoteId = null;
  let currentFilter = 'all';
  let editingNoteId = null;
  let selectedColor = 'yellow';

  async function fetchAll() {
    try {
      const [notesRes, tasksRes] = await Promise.all([
        fetch(`${API}/notes`, { headers: authHeaders() }),
        fetch(`${API}/tasks`, { headers: authHeaders() }),
      ]);
      if (notesRes.status === 401) { window.location.href = 'login.html'; return; }
      allNotes = await notesRes.json();
      allTasks = await tasksRes.json();
      applyColorFilter();
    } catch (e) {
      console.error('Fetch error:', e);
      const loading = document.getElementById('notes-loading');
      if (loading) loading.textContent = 'Could not load notes. Is the server running?';
    }
  }

  /* ─── NOTIFY DASHBOARD OF DATA CHANGES ─── */
  // Sets a localStorage key that dashboard.js watches via 'storage' event.
  // Any tab running dashboard.js will re-fetch notes+tasks when this fires.
  function notifyDashboard() {
    try {
      localStorage.setItem('tudu_notes_changed', Date.now().toString());
    } catch (e) { /* storage quota */ }
  }

  /* ─── RENDER ─── */
  function renderNotes(notes) {
    const grid = document.getElementById('notes-grid');
    if (!grid) return;
    grid.innerHTML = '';

    if (notes.length === 0) {
      grid.innerHTML = `
        <div class="notes-empty">
          <div class="empty-icon">📌</div>
          <p>No collections yet.<br/>Create your first one!</p>
        </div>`;
      return;
    }

    notes.forEach(note => {
      const card = buildNoteCard(note);
      grid.appendChild(card);
    });
  }

  function buildNoteCard(note) {
    const noteTasks = allTasks.filter(t => t.noteId === note._id);
    const completedCount = noteTasks.filter(t => t.completed).length;

    const card = document.createElement('div');
    card.className = 'note-card';
    card.dataset.color = note.color || 'yellow';
    card.dataset.id = note._id;

    const previewTasks = noteTasks.slice(0, 4).map(t => `
      <div class="note-task-item ${t.completed ? 'done' : ''}">
        <span class="note-task-check">${t.completed ? '☑' : '☐'}</span>
        <span>${escHtml(t.name)}</span>
      </div>
    `).join('');

    card.innerHTML = `
      <div class="note-card-header">
        <div class="note-card-title">${escHtml(note.title)}</div>
        <div class="note-card-actions">
          <button class="note-action-btn edit-note-btn" title="Edit" data-id="${note._id}">✏️</button>
          <button class="note-action-btn delete-note-btn" title="Delete" data-id="${note._id}">🗑</button>
        </div>
      </div>
      <div class="note-task-preview">
        ${previewTasks || '<span style="font-size:0.78rem;color:var(--charcoal-light);font-family:Fira Sans">No tasks yet.</span>'}
        ${noteTasks.length > 4 ? `<span style="font-size:0.72rem;color:var(--charcoal-light)">+${noteTasks.length - 4} more</span>` : ''}
      </div>
      <div class="note-card-footer">
        <span class="task-badge">${completedCount}/${noteTasks.length} done</span>
        <span>${noteTasks.filter(t=>!t.completed).length} pending</span>
      </div>
    `;

    card.addEventListener('click', function (e) {
      if (e.target.closest('.note-action-btn')) return;
      openNoteDetail(note);
    });

    card.querySelector('.edit-note-btn').addEventListener('click', e => { e.stopPropagation(); openEditModal(note); });
    card.querySelector('.delete-note-btn').addEventListener('click', e => { e.stopPropagation(); deleteNote(note._id); });

    return card;
  }

  /* ─── COLOR FILTER ─── */
  const filterColor = document.getElementById('filter-color');
  if (filterColor) {
    filterColor.addEventListener('change', applyColorFilter);
  }

  function applyColorFilter() {
    const val = filterColor ? filterColor.value : '';
    const filtered = val ? allNotes.filter(n => n.color === val) : allNotes;
    renderNotes(filtered);
  }

  /* ─── NEW/EDIT NOTE MODAL ─── */
  const newNoteModal = document.getElementById('new-note-modal');
  const closeNewNote = document.getElementById('close-new-note');
  const cancelNewNote = document.getElementById('cancel-new-note');
  const saveNewNote = document.getElementById('save-new-note');
  const noteTitleInput = document.getElementById('note-title-input');
  const colorPicker = document.getElementById('color-picker');
  const newNoteBtn = document.getElementById('new-note-btn');

  if (newNoteBtn) newNoteBtn.addEventListener('click', openNewModal);
  if (closeNewNote) closeNewNote.addEventListener('click', closeNoteModal);
  if (cancelNewNote) cancelNewNote.addEventListener('click', closeNoteModal);
  if (newNoteModal) newNoteModal.addEventListener('click', e => { if (e.target === newNoteModal) closeNoteModal(); });

  if (colorPicker) {
    colorPicker.addEventListener('click', function (e) {
      const swatch = e.target.closest('.color-swatch');
      if (!swatch) return;
      colorPicker.querySelectorAll('.color-swatch').forEach(s => s.classList.remove('active'));
      swatch.classList.add('active');
      selectedColor = swatch.dataset.color;
    });
  }

  function openNewModal() {
    editingNoteId = null;
    selectedColor = 'yellow';
    if (noteTitleInput) noteTitleInput.value = '';
    resetColorPicker('yellow');
    const title = document.getElementById('note-modal-title');
    if (title) title.textContent = 'New Collection';
    if (saveNewNote) saveNewNote.textContent = 'Create Collection';
    if (newNoteModal) newNoteModal.classList.remove('hidden');
    if (noteTitleInput) noteTitleInput.focus();
  }

  function openEditModal(note) {
    editingNoteId = note._id;
    selectedColor = note.color || 'yellow';
    if (noteTitleInput) noteTitleInput.value = note.title;
    resetColorPicker(selectedColor);
    const title = document.getElementById('note-modal-title');
    if (title) title.textContent = 'Edit Collection';
    if (saveNewNote) saveNewNote.textContent = 'Save Changes';
    if (newNoteModal) newNoteModal.classList.remove('hidden');
    if (noteTitleInput) noteTitleInput.focus();
  }

  function closeNoteModal() {
    if (newNoteModal) newNoteModal.classList.add('hidden');
    editingNoteId = null;
  }

  function resetColorPicker(color) {
    if (!colorPicker) return;
    colorPicker.querySelectorAll('.color-swatch').forEach(s => {
      s.classList.toggle('active', s.dataset.color === color);
    });
  }

  if (saveNewNote) {
    saveNewNote.addEventListener('click', async function () {
      const title = noteTitleInput?.value.trim();
      if (!title) { noteTitleInput?.focus(); return; }

      saveNewNote.disabled = true;
      saveNewNote.textContent = 'Saving…';

      try {
        const url = editingNoteId ? `${API}/notes/${editingNoteId}` : `${API}/notes`;
        const method = editingNoteId ? 'PUT' : 'POST';
        const res = await fetch(url, {
          method, headers: authHeaders(),
          body: JSON.stringify({ title, color: selectedColor }),
        });
        const data = await res.json();
        if (res.ok) {
          if (editingNoteId) allNotes = allNotes.map(n => n._id === editingNoteId ? data : n);
          else allNotes.unshift(data);
          applyColorFilter();
          closeNoteModal();
          notifyDashboard();
        }
      } catch (e) { console.error(e); }
      finally {
        saveNewNote.disabled = false;
        saveNewNote.textContent = editingNoteId ? 'Save Changes' : 'Create Collection';
      }
    });
  }

  /* ─── DELETE NOTE ─── */
  async function deleteNote(id) {
    if (!confirm('Delete this collection and all its tasks?')) return;
    try {
      const res = await fetch(`${API}/notes/${id}`, { method: 'DELETE', headers: authHeaders() });
      if (res.ok) {
        allNotes = allNotes.filter(n => n._id !== id);
        allTasks = allTasks.filter(t => t.noteId !== id);
        applyColorFilter();
        notifyDashboard();
        if (currentNoteId === id) {
          const modal = document.getElementById('note-detail-modal');
          if (modal) modal.classList.add('hidden');
          currentNoteId = null;
        }
      }
    } catch (e) { console.error(e); }
  }

  /* ─── NOTE DETAIL MODAL ─── */
  const noteDetailModal = document.getElementById('note-detail-modal');
  const closeDetailModal = document.getElementById('close-detail-modal');
  const detailNoteTitle = document.getElementById('detail-note-title');
  const detailModalHeader = document.getElementById('detail-modal-header');
  const newTaskInput = document.getElementById('new-task-input');
  const addTaskBtn = document.getElementById('add-task-btn');
  const taskListEl = document.getElementById('task-list');
  const filterBtns = document.querySelectorAll('.filter-btn');

  if (closeDetailModal) closeDetailModal.addEventListener('click', () => noteDetailModal.classList.add('hidden'));
  if (noteDetailModal) noteDetailModal.addEventListener('click', e => { if (e.target === noteDetailModal) noteDetailModal.classList.add('hidden'); });

  filterBtns.forEach(btn => {
    btn.addEventListener('click', function () {
      filterBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentFilter = btn.dataset.filter;
      renderTaskList();
    });
  });

  function openNoteDetail(note) {
    currentNoteId = note._id;
    currentFilter = 'all';
    filterBtns.forEach(b => b.classList.remove('active'));
    const allBtn = document.querySelector('.filter-btn[data-filter="all"]');
    if (allBtn) allBtn.classList.add('active');
    if (detailNoteTitle) detailNoteTitle.textContent = note.title;
    if (detailModalHeader) detailModalHeader.style.background = COLOR_MAP[note.color] || COLOR_MAP.yellow;
    renderTaskList();
    if (noteDetailModal) noteDetailModal.classList.remove('hidden');
    if (newTaskInput) newTaskInput.focus();
  }

  function renderTaskList() {
    if (!taskListEl) return;
    taskListEl.innerHTML = '';
    let tasks = allTasks.filter(t => t.noteId === currentNoteId);
    if (currentFilter === 'pending')   tasks = tasks.filter(t => !t.completed);
    if (currentFilter === 'completed') tasks = tasks.filter(t => t.completed);
    if (currentFilter === 'high')      tasks = tasks.filter(t => t.priority === 'high');

    if (tasks.length === 0) {
      taskListEl.innerHTML = '<li class="task-empty-state">No tasks here. Add one above!</li>';
      return;
    }
    tasks.forEach(task => taskListEl.appendChild(buildTaskItem(task)));
  }

  function buildTaskItem(task) {
    const li = document.createElement('li');
    li.className = `task-item${task.completed ? ' task-done' : ''}`;
    li.dataset.id = task._id;
    const overdue = !task.completed && isOverdue(task.dueDate);

    li.innerHTML = `
      <div class="task-check ${task.completed ? 'checked' : ''}" data-id="${task._id}"></div>
      <div class="task-content">
        <div class="task-name">${escHtml(task.name)}</div>
        <div class="task-meta">
          <span class="task-priority-badge priority-${task.priority || 'normal'}">${task.priority || 'normal'}</span>
          ${task.dueDate ? `<span class="task-due-label ${overdue ? 'overdue' : ''}">${overdue ? '⚠ ' : ''}${formatDate(task.dueDate)}</span>` : ''}
          ${task.reminder !== undefined && task.reminder !== '' ? '<span class="task-reminder-indicator">🔔</span>' : ''}
        </div>
      </div>
      <div class="task-actions">
        <button class="task-act-btn edit-task-btn" data-id="${task._id}">✏️</button>
        <button class="task-act-btn delete-task-btn" data-id="${task._id}">🗑</button>
      </div>
    `;

    li.querySelector('.task-check').addEventListener('click', () => toggleComplete(task));
    li.querySelector('.delete-task-btn').addEventListener('click', () => deleteTask(task._id));
    li.querySelector('.edit-task-btn').addEventListener('click', () => editTaskPrompt(task));
    return li;
  }

  /* ─── ADD TASK ─── */
  if (addTaskBtn) addTaskBtn.addEventListener('click', addTask);
  if (newTaskInput) newTaskInput.addEventListener('keydown', e => { if (e.key === 'Enter') addTask(); });

  async function addTask() {
    const name = newTaskInput?.value.trim();
    if (!name || !currentNoteId) return;

    const priority   = document.getElementById('new-task-priority')?.value || 'normal';
    const dueDateVal = document.getElementById('new-task-due-date')?.value || '';
    const dueTimeVal = document.getElementById('new-task-due-time')?.value || '';
    const dueDate    = dueDateVal
      ? (dueTimeVal ? `${dueDateVal}T${dueTimeVal}` : `${dueDateVal}T00:00`)
      : '';
    const reminder = document.getElementById('new-task-reminder')?.value;

    try {
      const res = await fetch(`${API}/tasks`, {
        method: 'POST', headers: authHeaders(),
        body: JSON.stringify({
          name, noteId: currentNoteId, priority,
          dueDate: dueDate || undefined,
          reminder: (reminder !== '' && reminder !== undefined) ? Number(reminder) : undefined,
        }),
      });
      const task = await res.json();
      if (res.ok) {
        allTasks.push(task);
        if (newTaskInput) newTaskInput.value = '';
        renderTaskList();
        applyColorFilter();
        scheduleReminder(task);
        notifyDashboard();
      }
    } catch (e) { console.error(e); }
  }

  async function toggleComplete(task) {
    try {
      const res = await fetch(`${API}/tasks/${task._id}`, {
        method: 'PUT', headers: authHeaders(),
        body: JSON.stringify({ completed: !task.completed }),
      });
      const updated = await res.json();
      if (res.ok) {
        allTasks = allTasks.map(t => t._id === task._id ? updated : t);
        renderTaskList();
        applyColorFilter();
        notifyDashboard();
      }
    } catch (e) { console.error(e); }
  }

  async function deleteTask(id) {
    try {
      const res = await fetch(`${API}/tasks/${id}`, { method: 'DELETE', headers: authHeaders() });
      if (res.ok) {
        allTasks = allTasks.filter(t => t._id !== id);
        renderTaskList();
        applyColorFilter();
        notifyDashboard();
      }
    } catch (e) { console.error(e); }
  }

  async function editTaskPrompt(task) {
    const newName = prompt('Edit task:', task.name);
    if (!newName || newName.trim() === task.name) return;
    try {
      const res = await fetch(`${API}/tasks/${task._id}`, {
        method: 'PUT', headers: authHeaders(),
        body: JSON.stringify({ name: newName.trim() }),
      });
      const updated = await res.json();
      if (res.ok) {
        allTasks = allTasks.map(t => t._id === task._id ? updated : t);
        renderTaskList();
      }
    } catch (e) { console.error(e); }
  }

  /* ─── REMINDER SCHEDULER ─── */
  function scheduleReminder(task) {
    if (!task.dueDate || task.reminder === undefined || task.reminder === '') return;
    if (Notification.permission !== 'granted') return;
    const dueTime = new Date(task.dueDate).getTime();
    const delay = dueTime - (Number(task.reminder) * 60000) - Date.now();
    if (delay <= 0) return;
    setTimeout(() => {
      new Notification('TUDU Reminder', {
        body: `Reminder: ${task.name} at ${new Date(dueTime).toLocaleTimeString()}`,
      });
    }, delay);
  }

  /* ─── GLOBAL SEARCH ─── */
  const globalSearch = document.getElementById('global-search');
  const searchResults = document.getElementById('search-results');
  const searchResultsInner = document.getElementById('search-results-inner');

  if (globalSearch) {
    globalSearch.addEventListener('input', function () {
      const q = globalSearch.value.trim().toLowerCase();
      if (!q) { searchResults?.classList.add('hidden'); return; }

      const noteMatches = allNotes.filter(n => n.title.toLowerCase().includes(q));
      const taskMatches = allTasks.filter(t => t.name.toLowerCase().includes(q));

      if (noteMatches.length === 0 && taskMatches.length === 0) {
        if (searchResultsInner) searchResultsInner.innerHTML = '<div class="search-item">No results found.</div>';
        searchResults?.classList.remove('hidden');
        return;
      }

      let html = '';
      noteMatches.forEach(n => {
        html += `<div class="search-item" data-type="note" data-id="${n._id}"><span>📌</span><div>${escHtml(n.title)}<div class="search-item-note">Collection</div></div></div>`;
      });
      taskMatches.forEach(t => {
        const note = allNotes.find(n => n._id === t.noteId);
        html += `<div class="search-item" data-type="task" data-note-id="${t.noteId}"><span>${t.completed ? '✅' : '☐'}</span><div>${escHtml(t.name)}<div class="search-item-note">${note ? escHtml(note.title) : ''}</div></div></div>`;
      });

      if (searchResultsInner) searchResultsInner.innerHTML = html;
      searchResults?.classList.remove('hidden');

      searchResultsInner.querySelectorAll('.search-item').forEach(item => {
        item.addEventListener('click', function () {
          const note = allNotes.find(n => n._id === (item.dataset.id || item.dataset.noteId));
          if (note) openNoteDetail(note);
          searchResults?.classList.add('hidden');
          globalSearch.value = '';
        });
      });
    });

    document.addEventListener('click', e => {
      if (!globalSearch.contains(e.target) && !searchResults?.contains(e.target)) {
        searchResults?.classList.add('hidden');
      }
    });
  }

  /* ─── INIT ─── */
  populateUser();
  fetchAll();

})();
