/* ═══════════════════════════════════════════════════
   NotaLux — dashboard.js
   Dashboard, sidebar, stats, modals, notes, tasks
═══════════════════════════════════════════════════ */

(function () {
  'use strict';

  const API = '';

  /* ─── AUTH GUARD ─── */
  const token = localStorage.getItem('notalux_token');
  const userRaw = localStorage.getItem('notalux_user');

  if (!token) {
    window.location.href = 'login.html';
    return;
  }

  const currentUser = userRaw ? JSON.parse(userRaw) : {};

  /* ─── HELPERS ─── */
  function authHeaders() {
    return { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` };
  }


  /* ─── BROADCAST NOTE CHANGE ─── */
  // Called after any note/task mutation so other open tabs (e.g. sticky-notes.html)
  // and the dashboard itself stay in sync via the storage event.
  function notifyDashboard() {
    try {
      localStorage.setItem('tudu_notes_changed', Date.now().toString());
    } catch (e) { /* quota */ }
  }

  function formatDate(dateStr) {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    return d.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  }

  function formatDateShort(dateStr) {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }

  function isOverdue(dateStr) {
    if (!dateStr) return false;
    return new Date(dateStr) < new Date();
  }

  function greet() {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 18) return 'Good afternoon';
    return 'Good evening';
  }

  function animateCounter(el, target) {
    const duration = 900;
    const start = performance.now();
    const from = 0;
    function step(now) {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      el.textContent = Math.round(from + eased * (target - from));
      if (progress < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  /* ─── POPULATE USER INFO ─── */
  function populateUser() {
    const name = currentUser.name || 'User';
    const email = currentUser.email || '';
    const initial = name.charAt(0).toUpperCase();

    // Sidebar
    const sidebarName = document.getElementById('sidebar-username');
    const sidebarEmail = document.getElementById('sidebar-email');
    const userAvatar = document.getElementById('user-avatar');
    const topbarAvatar = document.getElementById('topbar-avatar');

    if (sidebarName) sidebarName.textContent = name;
    if (sidebarEmail) sidebarEmail.textContent = email;
    if (userAvatar) userAvatar.textContent = initial;
    if (topbarAvatar) topbarAvatar.textContent = initial;

    // Dashboard welcome
    const welcomeHeading = document.getElementById('welcome-heading');
    const welcomeSub = document.getElementById('welcome-sub');
    const welcomeDate = document.getElementById('welcome-date');

    if (welcomeHeading) welcomeHeading.textContent = `${greet()}, ${name.split(' ')[0]}.`;
    if (welcomeSub) welcomeSub.textContent = "Here's what's on your plate today.";

    if (welcomeDate) {
      const now = new Date();
      welcomeDate.innerHTML = `
        <strong>${now.toLocaleDateString('en-US', { weekday: 'long' })}</strong><br>
        ${now.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}
      `;
    }

    // Profile page
    const profileNameDisplay = document.getElementById('profile-name-display');
    const profileEmailDisplay = document.getElementById('profile-email-display');
    const profileAvatarLarge = document.getElementById('profile-avatar-large');
    const profileJoined = document.getElementById('profile-joined');
    const profileNameInput = document.getElementById('profile-name');
    const profileEmailInput = document.getElementById('profile-email');

    if (profileNameDisplay) profileNameDisplay.textContent = name;
    if (profileEmailDisplay) profileEmailDisplay.textContent = email;
    if (profileAvatarLarge) profileAvatarLarge.textContent = initial;
    if (profileJoined && currentUser.createdAt) {
      profileJoined.textContent = `Member since ${new Date(currentUser.createdAt).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}`;
    }
    if (profileNameInput) profileNameInput.value = name;
    if (profileEmailInput) profileEmailInput.value = email;
  }

  /* ─── SIDEBAR TOGGLE ─── */
  const sidebar = document.getElementById('sidebar');
  const menuToggle = document.getElementById('menu-toggle');
  const sidebarClose = document.getElementById('sidebar-close');

  if (menuToggle) menuToggle.addEventListener('click', () => sidebar.classList.add('open'));
  if (sidebarClose) sidebarClose.addEventListener('click', () => sidebar.classList.remove('open'));

  document.addEventListener('click', function (e) {
    if (sidebar && sidebar.classList.contains('open')) {
      if (!sidebar.contains(e.target) && !menuToggle.contains(e.target)) {
        sidebar.classList.remove('open');
      }
    }
  });

  /* ─── LOGOUT ─── */
  const logoutBtn = document.getElementById('logout-btn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', function () {
      localStorage.removeItem('notalux_token');
      localStorage.removeItem('notalux_user');
      window.location.href = 'login.html';
    });
  }

  /* ─── NOTE COLOR MAP ─── */
  const COLOR_MAP = {
    yellow: '#FFF3B0',
    pink:   '#F6D6D8',
    green:  '#C8DFC6',
    blue:   '#C6D9F0',
    purple: '#DDD0F0',
    orange: '#FFD9B0',
  };

  /* ─── FETCH ALL NOTES ─── */
  let allNotes = [];
  let allTasks = [];

  async function fetchNotes() {
    try {
      const res = await fetch(`${API}/notes`, { headers: authHeaders() });
      if (res.status === 401) { window.location.href = 'login.html'; return; }
      allNotes = await res.json();
      renderNotesGrid();
      updateStats();
    } catch (e) {
      console.error('Failed to fetch notes:', e);
    }
  }

  async function fetchTasks() {
    try {
      const res = await fetch(`${API}/tasks`, { headers: authHeaders() });
      allTasks = await res.json();
      updateStats();
      renderReminders();
      renderCompleted();
    } catch (e) {
      console.error('Failed to fetch tasks:', e);
    }
  }

  /* ─── RENDER NOTES GRID ─── */
  function renderNotesGrid() {
    const grid = document.getElementById('notes-grid');
    const empty = document.getElementById('notes-empty');
    const loading = document.getElementById('notes-loading');
    if (!grid) return;

    if (loading) loading.remove();

    // Remove existing note cards (keep empty state)
    grid.querySelectorAll('.note-card').forEach(c => c.remove());

    if (allNotes.length === 0) {
      if (empty) empty.classList.remove('hidden');
      return;
    }

    if (empty) empty.classList.add('hidden');

    allNotes.forEach(note => {
      const card = buildNoteCard(note);
      grid.appendChild(card);
    });
  }

  function buildNoteCard(note) {
    // Get tasks for this note
    const noteTasks = allTasks.filter(t => t.noteId === note._id);
    const completedCount = noteTasks.filter(t => t.completed).length;
    const color = note.color || 'yellow';

    const card = document.createElement('div');
    card.className = 'note-card';
    card.dataset.color = color;
    card.dataset.id = note._id;

    // Task preview (up to 3)
    const previewTasks = noteTasks.slice(0, 3).map(t => `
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
        ${noteTasks.length > 3 ? `<span style="font-size:0.72rem;color:var(--charcoal-light);font-family:Fira Sans">+${noteTasks.length - 3} more</span>` : ''}
      </div>
      <div class="note-card-footer">
        <div class="note-task-count">
          <span class="task-badge">${completedCount}/${noteTasks.length} done</span>
        </div>
        <span>${formatDateShort(note.updatedAt || note.createdAt)}</span>
      </div>
    `;

    // Click card body → open note detail
    card.addEventListener('click', function (e) {
      if (e.target.closest('.note-action-btn')) return;
      openNoteDetail(note);
    });

    // Edit button
    card.querySelector('.edit-note-btn').addEventListener('click', function (e) {
      e.stopPropagation();
      openEditNoteModal(note);
    });

    // Delete button
    card.querySelector('.delete-note-btn').addEventListener('click', function (e) {
      e.stopPropagation();
      deleteNote(note._id);
    });

    return card;
  }

  /* ─── UPDATE STATS ─── */
  function updateStats() {
    const totalTasks = allTasks.length;
    const completedTasks = allTasks.filter(t => t.completed).length;
    const pendingTasks = totalTasks - completedTasks;

    const elCollections = document.getElementById('stat-collections');
    const elTotal = document.getElementById('stat-total');
    const elCompleted = document.getElementById('stat-completed');
    const elPending = document.getElementById('stat-pending');

    if (elCollections) animateCounter(elCollections, allNotes.length);
    if (elTotal)       animateCounter(elTotal, totalTasks);
    if (elCompleted)   animateCounter(elCompleted, completedTasks);
    if (elPending)     animateCounter(elPending, pendingTasks);

    // Profile stats
    const psCollections = document.getElementById('ps-collections');
    const psTasks = document.getElementById('ps-tasks');
    const psDone = document.getElementById('ps-done');
    if (psCollections) psCollections.textContent = allNotes.length;
    if (psTasks) psTasks.textContent = totalTasks;
    if (psDone) psDone.textContent = completedTasks;
  }

  /* ─── RENDER REMINDERS ─── */
  function renderReminders() {
    const list = document.getElementById('reminders-list');
    const empty = document.getElementById('reminders-empty');
    if (!list) return;

    const upcoming = allTasks.filter(t =>
      !t.completed && t.dueDate && t.reminder !== undefined && t.reminder !== '' && !isOverdue(t.dueDate)
    ).sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate)).slice(0, 5);

    list.querySelectorAll('.reminder-item').forEach(el => el.remove());

    if (upcoming.length === 0) {
      if (empty) empty.style.display = 'block';
      return;
    }

    if (empty) empty.style.display = 'none';

    upcoming.forEach(task => {
      const item = document.createElement('div');
      item.className = 'reminder-item';
      item.innerHTML = `
        <span class="reminder-icon">🔔</span>
        <div class="reminder-info">
          <div class="reminder-task">${escHtml(task.name)}</div>
          <div class="reminder-time">${formatDate(task.dueDate)}</div>
        </div>
      `;
      list.appendChild(item);
    });
  }

  /* ─── RENDER COMPLETED ─── */
  function renderCompleted() {
    const list = document.getElementById('completed-list');
    const empty = document.getElementById('completed-empty');
    if (!list) return;

    const completed = allTasks.filter(t => t.completed)
      .sort((a, b) => new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt))
      .slice(0, 5);

    list.querySelectorAll('.completed-item').forEach(el => el.remove());

    if (completed.length === 0) {
      if (empty) empty.style.display = 'block';
      return;
    }

    if (empty) empty.style.display = 'none';

    completed.forEach(task => {
      const note = allNotes.find(n => n._id === task.noteId);
      const item = document.createElement('div');
      item.className = 'completed-item';
      item.innerHTML = `
        <span class="reminder-icon">✅</span>
        <div class="reminder-info">
          <div class="reminder-task" style="text-decoration:line-through;opacity:0.7">${escHtml(task.name)}</div>
          <div class="reminder-time">${note ? escHtml(note.title) : ''}</div>
        </div>
      `;
      list.appendChild(item);
    });
  }

  /* ─── NEW COLLECTION MODAL ─── */
  const newNoteBtn = document.getElementById('new-note-btn');
  const newNoteModal = document.getElementById('new-note-modal');
  const closeNewNote = document.getElementById('close-new-note');
  const cancelNewNote = document.getElementById('cancel-new-note');
  const saveNewNote = document.getElementById('save-new-note');
  const noteTitleInput = document.getElementById('note-title-input');
  const colorPicker = document.getElementById('color-picker');

  let selectedColor = 'yellow';
  let editingNoteId = null;

  if (newNoteBtn) newNoteBtn.addEventListener('click', () => openNewNoteModal());
  if (closeNewNote) closeNewNote.addEventListener('click', closeNoteModal);
  if (cancelNewNote) cancelNewNote.addEventListener('click', closeNoteModal);

  // Color swatch selection
  if (colorPicker) {
    colorPicker.addEventListener('click', function (e) {
      const swatch = e.target.closest('.color-swatch');
      if (!swatch) return;
      colorPicker.querySelectorAll('.color-swatch').forEach(s => s.classList.remove('active'));
      swatch.classList.add('active');
      selectedColor = swatch.dataset.color;
    });
  }

  function openNewNoteModal() {
    editingNoteId = null;
    if (noteTitleInput) noteTitleInput.value = '';
    selectedColor = 'yellow';
    if (colorPicker) {
      colorPicker.querySelectorAll('.color-swatch').forEach(s => s.classList.remove('active'));
      const firstSwatch = colorPicker.querySelector('[data-color="yellow"]');
      if (firstSwatch) firstSwatch.classList.add('active');
    }
    const title = document.getElementById('note-modal-title');
    if (title) title.textContent = 'New Collection';
    if (saveNewNote) saveNewNote.textContent = 'Create Collection';
    if (newNoteModal) newNoteModal.classList.remove('hidden');
    if (noteTitleInput) noteTitleInput.focus();
  }

  function openEditNoteModal(note) {
    editingNoteId = note._id;
    if (noteTitleInput) noteTitleInput.value = note.title;
    selectedColor = note.color || 'yellow';
    if (colorPicker) {
      colorPicker.querySelectorAll('.color-swatch').forEach(s => s.classList.remove('active'));
      const activeSwatch = colorPicker.querySelector(`[data-color="${selectedColor}"]`);
      if (activeSwatch) activeSwatch.classList.add('active');
    }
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

  // Close modal on overlay click
  if (newNoteModal) {
    newNoteModal.addEventListener('click', function (e) {
      if (e.target === newNoteModal) closeNoteModal();
    });
  }

  if (saveNewNote) {
    saveNewNote.addEventListener('click', async function () {
      const title = noteTitleInput ? noteTitleInput.value.trim() : '';
      if (!title) {
        noteTitleInput.focus();
        noteTitleInput.style.borderColor = '#E74C3C';
        setTimeout(() => noteTitleInput.style.borderColor = '', 1500);
        return;
      }

      saveNewNote.disabled = true;
      saveNewNote.textContent = 'Saving…';

      try {
        let res, data;

        if (editingNoteId) {
          // Edit existing
          res = await fetch(`${API}/notes/${editingNoteId}`, {
            method: 'PUT',
            headers: authHeaders(),
            body: JSON.stringify({ title, color: selectedColor }),
          });
        } else {
          // Create new
          res = await fetch(`${API}/notes`, {
            method: 'POST',
            headers: authHeaders(),
            body: JSON.stringify({ title, color: selectedColor }),
          });
        }

        data = await res.json();

        if (res.ok) {
          if (editingNoteId) {
            allNotes = allNotes.map(n => n._id === editingNoteId ? data : n);
          } else {
            allNotes.unshift(data);
          }
          renderNotesGrid();
          updateStats();
          closeNoteModal();
          notifyDashboard();
        }
      } catch (e) {
        console.error('Save note error:', e);
      } finally {
        saveNewNote.disabled = false;
        saveNewNote.textContent = editingNoteId ? 'Save Changes' : 'Create Collection';
      }
    });
  }

  /* ─── DELETE NOTE ─── */
  async function deleteNote(noteId) {
    if (!confirm('Delete this collection and all its tasks?')) return;
    try {
      const res = await fetch(`${API}/notes/${noteId}`, {
        method: 'DELETE',
        headers: authHeaders(),
      });
      if (res.ok) {
        allNotes = allNotes.filter(n => n._id !== noteId);
        allTasks = allTasks.filter(t => t.noteId !== noteId);
        renderNotesGrid();
        updateStats();
        notifyDashboard();
      }
    } catch (e) {
      console.error('Delete note error:', e);
    }
  }

  /* ─── NOTE DETAIL MODAL (task management) ─── */
  let currentNoteId = null;
  let currentFilter = 'all';

  const noteDetailModal = document.getElementById('note-detail-modal');
  const closeDetailModal = document.getElementById('close-detail-modal');
  const detailNoteTitle = document.getElementById('detail-note-title');
  const detailModalHeader = document.getElementById('detail-modal-header');
  const newTaskInput = document.getElementById('new-task-input');
  const addTaskBtn = document.getElementById('add-task-btn');
  const taskList = document.getElementById('task-list');
  const filterBtns = document.querySelectorAll('.filter-btn');

  if (closeDetailModal) closeDetailModal.addEventListener('click', () => noteDetailModal.classList.add('hidden'));

  if (noteDetailModal) {
    noteDetailModal.addEventListener('click', function (e) {
      if (e.target === noteDetailModal) noteDetailModal.classList.add('hidden');
    });
  }

  // Filter buttons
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
    if (detailNoteTitle) detailNoteTitle.textContent = note.title;

    // Set header color
    if (detailModalHeader) {
      detailModalHeader.style.background = COLOR_MAP[note.color] || COLOR_MAP.yellow;
    }

    // Reset filter
    currentFilter = 'all';
    filterBtns.forEach(b => b.classList.remove('active'));
    const allBtn = document.querySelector('.filter-btn[data-filter="all"]');
    if (allBtn) allBtn.classList.add('active');

    renderTaskList();
    if (noteDetailModal) noteDetailModal.classList.remove('hidden');
    if (newTaskInput) newTaskInput.focus();
  }

  function renderTaskList() {
    if (!taskList) return;
    taskList.innerHTML = '';

    let tasks = allTasks.filter(t => t.noteId === currentNoteId);

    // Apply filter
    if (currentFilter === 'pending')   tasks = tasks.filter(t => !t.completed);
    if (currentFilter === 'completed') tasks = tasks.filter(t => t.completed);
    if (currentFilter === 'high')      tasks = tasks.filter(t => t.priority === 'high');

    if (tasks.length === 0) {
      taskList.innerHTML = '<li class="task-empty-state">No tasks here. Add one above!</li>';
      return;
    }

    tasks.forEach(task => {
      const li = buildTaskItem(task);
      taskList.appendChild(li);
    });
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
          ${task.dueDate ? `<span class="task-due-label ${overdue ? 'overdue' : ''}">
            ${overdue ? '⚠ ' : ''}${formatDate(task.dueDate)}
          </span>` : ''}
          ${task.reminder !== undefined && task.reminder !== '' ? '<span class="task-reminder-indicator">🔔 Reminder set</span>' : ''}
        </div>
      </div>
      <div class="task-actions">
        <button class="task-act-btn edit-task-btn" title="Edit" data-id="${task._id}">✏️</button>
        <button class="task-act-btn delete-task-btn" title="Delete" data-id="${task._id}">🗑</button>
      </div>
    `;

    // Toggle complete
    li.querySelector('.task-check').addEventListener('click', () => toggleTaskComplete(task));

    // Delete
    li.querySelector('.delete-task-btn').addEventListener('click', () => deleteTask(task._id));

    // Edit (inline rename for simplicity)
    li.querySelector('.edit-task-btn').addEventListener('click', () => promptEditTask(task));

    return li;
  }

  /* ─── ADD TASK ─── */
  if (addTaskBtn) {
    addTaskBtn.addEventListener('click', addNewTask);
  }

  if (newTaskInput) {
    newTaskInput.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') addNewTask();
    });
  }

  async function addNewTask() {
    const name = newTaskInput ? newTaskInput.value.trim() : '';
    if (!name || !currentNoteId) return;

    const priority  = document.getElementById('new-task-priority')?.value || 'normal';
    const dueDateVal = document.getElementById('new-task-due-date')?.value || '';
    const dueTimeVal = document.getElementById('new-task-due-time')?.value || '';
    // Combine date + time into ISO string; if only date is set, use midnight
    const dueDate = dueDateVal
      ? (dueTimeVal ? `${dueDateVal}T${dueTimeVal}` : `${dueDateVal}T00:00`)
      : '';
    const reminder = document.getElementById('new-task-reminder')?.value;

    try {
      const res = await fetch(`${API}/tasks`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          name,
          noteId: currentNoteId,
          priority,
          dueDate: dueDate || undefined,
          reminder: reminder !== undefined && reminder !== '' ? Number(reminder) : undefined,
        }),
      });

      const task = await res.json();

      if (res.ok) {
        allTasks.push(task);
        if (newTaskInput) newTaskInput.value = '';
        renderTaskList();
        renderNotesGrid();
        updateStats();
        scheduleReminder(task);
        notifyDashboard();
      }
    } catch (e) {
      console.error('Add task error:', e);
    }
  }

  /* ─── TOGGLE TASK COMPLETE ─── */
  async function toggleTaskComplete(task) {
    const li = taskList ? taskList.querySelector(`[data-id="${task._id}"]`) : null;
    if (li) li.classList.add('completing');

    try {
      const res = await fetch(`${API}/tasks/${task._id}`, {
        method: 'PUT',
        headers: authHeaders(),
        body: JSON.stringify({ completed: !task.completed }),
      });

      const updated = await res.json();

      if (res.ok) {
        allTasks = allTasks.map(t => t._id === task._id ? updated : t);
        renderTaskList();
        renderNotesGrid();
        updateStats();
        renderCompleted();
        notifyDashboard();
      }
    } catch (e) {
      console.error('Toggle task error:', e);
      if (li) li.classList.remove('completing');
    }
  }

  /* ─── DELETE TASK ─── */
  async function deleteTask(taskId) {
    try {
      const res = await fetch(`${API}/tasks/${taskId}`, {
        method: 'DELETE',
        headers: authHeaders(),
      });
      if (res.ok) {
        allTasks = allTasks.filter(t => t._id !== taskId);
        renderTaskList();
        renderNotesGrid();
        updateStats();
        renderCompleted();
        notifyDashboard();
      }
    } catch (e) {
      console.error('Delete task error:', e);
    }
  }

  /* ─── EDIT TASK (prompt) ─── */
  async function promptEditTask(task) {
    const newName = prompt('Edit task:', task.name);
    if (!newName || newName.trim() === task.name) return;

    try {
      const res = await fetch(`${API}/tasks/${task._id}`, {
        method: 'PUT',
        headers: authHeaders(),
        body: JSON.stringify({ name: newName.trim() }),
      });
      const updated = await res.json();
      if (res.ok) {
        allTasks = allTasks.map(t => t._id === task._id ? updated : t);
        renderTaskList();
        renderNotesGrid();
      }
    } catch (e) {
      console.error('Edit task error:', e);
    }
  }

  /* ─── QUICK ADD TASK MODAL (dashboard) ─── */
  const addTaskModal = document.getElementById('add-task-modal');
  const closeTaskModal = document.getElementById('close-task-modal');
  const cancelTask = document.getElementById('cancel-task');
  const saveTask = document.getElementById('save-task');
  const taskNoteSelect = document.getElementById('task-note-select');

  if (closeTaskModal) closeTaskModal.addEventListener('click', () => addTaskModal.classList.add('hidden'));
  if (cancelTask) cancelTask.addEventListener('click', () => addTaskModal.classList.add('hidden'));

  function openQuickAddTask() {
    // Populate note select
    if (taskNoteSelect) {
      taskNoteSelect.innerHTML = allNotes.map(n =>
        `<option value="${n._id}">${escHtml(n.title)}</option>`
      ).join('');
    }
    if (addTaskModal) addTaskModal.classList.remove('hidden');
  }

  if (saveTask) {
    saveTask.addEventListener('click', async function () {
      const name = document.getElementById('task-name-input')?.value.trim();
      const noteId = taskNoteSelect?.value;
      if (!name || !noteId) return;

      const priority    = document.getElementById('task-priority')?.value || 'normal';
      const dueDateVal  = document.getElementById('task-due-date')?.value || '';
      const dueTimeVal  = document.getElementById('task-due-time')?.value || '';
      const dueDate     = dueDateVal
        ? (dueTimeVal ? `${dueDateVal}T${dueTimeVal}` : `${dueDateVal}T00:00`)
        : '';
      const reminder = document.getElementById('task-reminder')?.value;

      try {
        const res = await fetch(`${API}/tasks`, {
          method: 'POST',
          headers: authHeaders(),
          body: JSON.stringify({
            name, noteId, priority,
            dueDate: dueDate || undefined,
            reminder: reminder !== '' ? Number(reminder) : undefined,
          }),
        });
        const task = await res.json();
        if (res.ok) {
          allTasks.push(task);
          renderNotesGrid();
          updateStats();
          renderReminders();
          scheduleReminder(task);
          notifyDashboard();
          addTaskModal.classList.add('hidden');
          document.getElementById('task-name-input').value = '';
        }
      } catch (e) {
        console.error('Quick add task error:', e);
      }
    });
  }

  /* ─── GLOBAL SEARCH ─── */
  const globalSearch = document.getElementById('global-search');
  const searchResults = document.getElementById('search-results');
  const searchResultsInner = document.getElementById('search-results-inner');

  if (globalSearch) {
    globalSearch.addEventListener('input', function () {
      const q = globalSearch.value.trim().toLowerCase();
      if (!q) {
        if (searchResults) searchResults.classList.add('hidden');
        return;
      }

      const noteMatches = allNotes.filter(n => n.title.toLowerCase().includes(q));
      const taskMatches = allTasks.filter(t => t.name.toLowerCase().includes(q));

      if (noteMatches.length === 0 && taskMatches.length === 0) {
        if (searchResultsInner) searchResultsInner.innerHTML = '<div class="search-item" style="color:var(--charcoal-light)">No results found.</div>';
        if (searchResults) searchResults.classList.remove('hidden');
        return;
      }

      let html = '';
      noteMatches.forEach(n => {
        html += `<div class="search-item" data-type="note" data-id="${n._id}">
          <span>📌</span>
          <div>
            <div>${escHtml(n.title)}</div>
            <div class="search-item-note">Collection</div>
          </div>
        </div>`;
      });
      taskMatches.forEach(t => {
        const note = allNotes.find(n => n._id === t.noteId);
        html += `<div class="search-item" data-type="task" data-id="${t._id}" data-note-id="${t.noteId}">
          <span>${t.completed ? '✅' : '☐'}</span>
          <div>
            <div>${escHtml(t.name)}</div>
            <div class="search-item-note">${note ? escHtml(note.title) : ''}</div>
          </div>
        </div>`;
      });

      if (searchResultsInner) searchResultsInner.innerHTML = html;
      if (searchResults) searchResults.classList.remove('hidden');

      // Click on result
      searchResultsInner.querySelectorAll('.search-item').forEach(item => {
        item.addEventListener('click', function () {
          if (item.dataset.type === 'note') {
            const note = allNotes.find(n => n._id === item.dataset.id);
            if (note) openNoteDetail(note);
          } else {
            const note = allNotes.find(n => n._id === item.dataset.noteId);
            if (note) openNoteDetail(note);
          }
          if (searchResults) searchResults.classList.add('hidden');
          globalSearch.value = '';
        });
      });
    });

    document.addEventListener('click', function (e) {
      if (!globalSearch.contains(e.target) && searchResults && !searchResults.contains(e.target)) {
        searchResults.classList.add('hidden');
      }
    });
  }

  /* ─── REMINDER SCHEDULER ─── */
  function scheduleReminder(task) {
    if (!task.dueDate || task.reminder === undefined || task.reminder === '') return;
    if (Notification.permission !== 'granted') return;

    const dueTime = new Date(task.dueDate).getTime();
    const reminderTime = dueTime - (Number(task.reminder) * 60 * 1000);
    const delay = reminderTime - Date.now();

    if (delay <= 0) return; // already passed

    setTimeout(() => {
      new Notification('TUDU Reminder', {
        body: `Reminder: ${task.name} at ${new Date(dueTime).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}`,
        icon: '/favicon.ico',
      });
    }, delay);
  }

  // Request notification permission button
  const notifBtn = document.getElementById('notification-btn');
  if (notifBtn) {
    notifBtn.addEventListener('click', function () {
      if (Notification.permission === 'default') {
        Notification.requestPermission().then(perm => {
          if (perm === 'granted') {
            allTasks.forEach(scheduleReminder);
          }
        });
      }
    });
  }

  /* ─── PROFILE FORM ─── */
  const profileForm = document.getElementById('profile-form');
  if (profileForm) {
    profileForm.addEventListener('submit', async function (e) {
      e.preventDefault();
      const name  = document.getElementById('profile-name')?.value.trim();
      const email = document.getElementById('profile-email')?.value.trim();
      const alert = document.getElementById('profile-alert');

      try {
        const res = await fetch(`${API}/users/profile`, {
          method: 'PUT',
          headers: authHeaders(),
          body: JSON.stringify({ name, email }),
        });
        const data = await res.json();
        if (res.ok) {
          localStorage.setItem('notalux_user', JSON.stringify(data));
          if (alert) { alert.className = 'auth-alert success'; alert.textContent = '✓ Profile updated.'; }
          populateUser();
        } else {
          if (alert) { alert.className = 'auth-alert error'; alert.textContent = data.error || 'Update failed.'; }
        }
      } catch (err) {
        if (alert) { alert.className = 'auth-alert error'; alert.textContent = 'Connection error.'; }
      }
    });
  }

  /* ─── PASSWORD FORM ─── */
  const passwordForm = document.getElementById('password-form');
  if (passwordForm) {
    passwordForm.addEventListener('submit', async function (e) {
      e.preventDefault();
      const currentPw = document.getElementById('current-pw')?.value;
      const newPw     = document.getElementById('new-pw')?.value;
      const confirmPw = document.getElementById('confirm-pw')?.value;
      const alert     = document.getElementById('pw-alert');

      if (newPw !== confirmPw) {
        if (alert) { alert.className = 'auth-alert error'; alert.textContent = 'Passwords do not match.'; }
        return;
      }
      if (newPw.length < 8) {
        if (alert) { alert.className = 'auth-alert error'; alert.textContent = 'Password must be at least 8 characters.'; }
        return;
      }

      try {
        const res = await fetch(`${API}/users/password`, {
          method: 'PUT',
          headers: authHeaders(),
          body: JSON.stringify({ currentPassword: currentPw, newPassword: newPw }),
        });
        const data = await res.json();
        if (res.ok) {
          if (alert) { alert.className = 'auth-alert success'; alert.textContent = '✓ Password updated.'; }
          passwordForm.reset();
        } else {
          if (alert) { alert.className = 'auth-alert error'; alert.textContent = data.error || 'Update failed.'; }
        }
      } catch (err) {
        if (alert) { alert.className = 'auth-alert error'; alert.textContent = 'Connection error.'; }
      }
    });
  }

  /* ─── DELETE ACCOUNT ─── */
  const deleteAccountBtn = document.getElementById('delete-account-btn');
  const confirmDeleteModal = document.getElementById('confirm-delete-modal');
  const closeDeleteModal = document.getElementById('close-delete-modal');
  const cancelDelete = document.getElementById('cancel-delete');
  const confirmDelete = document.getElementById('confirm-delete');
  const deleteConfirmInput = document.getElementById('delete-confirm-input');

  if (deleteAccountBtn) deleteAccountBtn.addEventListener('click', () => confirmDeleteModal.classList.remove('hidden'));
  if (closeDeleteModal) closeDeleteModal.addEventListener('click', () => confirmDeleteModal.classList.add('hidden'));
  if (cancelDelete) cancelDelete.addEventListener('click', () => confirmDeleteModal.classList.add('hidden'));

  if (confirmDelete) {
    confirmDelete.addEventListener('click', async function () {
      if (deleteConfirmInput.value !== 'DELETE') {
        deleteConfirmInput.style.borderColor = '#E74C3C';
        return;
      }
      try {
        const res = await fetch(`${API}/users/account`, {
          method: 'DELETE',
          headers: authHeaders(),
        });
        if (res.ok) {
          localStorage.removeItem('notalux_token');
          localStorage.removeItem('notalux_user');
          window.location.href = 'index.html';
        }
      } catch (e) {
        console.error('Delete account error:', e);
      }
    });
  }

  /* ─── ESCAPE HTML HELPER ─── */
  function escHtml(str) {
    if (!str) return '';
    return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  }


  /* ─── CROSS-PAGE SYNC ─── */
  // The browser storage event fires in all OTHER same-origin tabs when
  // stickynotes.js (or any page) writes 'tudu_notes_changed'. Dashboard re-fetches.
  // The writer's own tab never receives its own storage event, so no loop is possible.
  let _syncTimer = null;
  function debouncedSync() {
    clearTimeout(_syncTimer);
    _syncTimer = setTimeout(function () {
      fetchNotes().then(() => fetchTasks());
    }, 250);
  }

  window.addEventListener('storage', function (e) {
    if (e.key === 'tudu_notes_changed') {
      debouncedSync();
    }
  });

  // Re-sync when the user switches back to this tab after editing in sticky-notes.html
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible') {
      debouncedSync();
    }
  });

  /* ─── INIT ─── */
  populateUser();
  fetchNotes().then(() => fetchTasks());

  // Request notification permission on load if not yet decided
  if (Notification.permission === 'default') {
    setTimeout(() => Notification.requestPermission(), 3000);
  }

})();
