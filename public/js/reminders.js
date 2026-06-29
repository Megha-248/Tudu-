/* ═══════════════════════════════════════════════════
   NotaLux — reminders.js
   Reminders page — groups tasks by time status,
   schedules browser notifications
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
    return new Date(dateStr).toLocaleString('en-US', {
      weekday: 'short', month: 'short', day: 'numeric',
      hour: '2-digit', minute: '2-digit'
    });
  }

  function isToday(dateStr) {
    if (!dateStr) return false;
    const d = new Date(dateStr);
    const now = new Date();
    return d.getDate() === now.getDate() &&
           d.getMonth() === now.getMonth() &&
           d.getFullYear() === now.getFullYear();
  }

  function isOverdue(dateStr) {
    return dateStr && new Date(dateStr) < new Date();
  }

  /* ─── POPULATE USER ─── */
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
    if (sidebar && sidebar.classList.contains('open') && !sidebar.contains(e.target) && menuToggle && !menuToggle.contains(e.target)) {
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

  /* ─── NOTIFICATION PERMISSION ─── */
  const requestNotifBtn = document.getElementById('request-notif-btn');
  const notifBanner = document.getElementById('notif-banner');

  function updateNotifUI() {
    if (Notification.permission === 'granted') {
      if (notifBanner) notifBanner.classList.remove('hidden');
      if (requestNotifBtn) requestNotifBtn.textContent = '✓ Notifications Enabled';
    } else if (Notification.permission === 'denied') {
      if (requestNotifBtn) {
        requestNotifBtn.textContent = 'Notifications Blocked';
        requestNotifBtn.disabled = true;
        requestNotifBtn.style.opacity = '0.6';
      }
    }
  }

  if (requestNotifBtn) {
    requestNotifBtn.addEventListener('click', async function () {
      const perm = await Notification.requestPermission();
      updateNotifUI();
      if (perm === 'granted') {
        schedulePendingReminders();
      }
    });
  }

  updateNotifUI();

  /* ─── FETCH DATA ─── */
  let allNotes = [];
  let allTasks = [];

  async function fetchAll() {
    try {
      const [notesRes, tasksRes] = await Promise.all([
        fetch(`${API}/notes`, { headers: authHeaders() }),
        fetch(`${API}/tasks`, { headers: authHeaders() }),
      ]);
      if (notesRes.status === 401) { window.location.href = 'login.html'; return; }
      allNotes = await notesRes.json();
      allTasks = await tasksRes.json();
      renderAllGroups();
      schedulePendingReminders();
    } catch (e) {
      console.error('Fetch error:', e);
    }
  }

  /* ─── RENDER GROUPS ─── */
  function renderAllGroups() {
    const withReminder = allTasks.filter(t => t.dueDate && t.reminder !== undefined && t.reminder !== '');
    const tasksWithDue = allTasks.filter(t => t.dueDate);

    // Overdue — past due, not completed
    const overdue = tasksWithDue.filter(t => !t.completed && isOverdue(t.dueDate));
    // Today — due today, not completed
    const today   = tasksWithDue.filter(t => !t.completed && isToday(t.dueDate) && !isOverdue(t.dueDate));
    // Upcoming — future due dates, not completed
    const upcoming = tasksWithDue.filter(t =>
      !t.completed && !isToday(t.dueDate) && !isOverdue(t.dueDate)
    ).sort((a,b) => new Date(a.dueDate) - new Date(b.dueDate));
    // Reminder sent — tasks where reminder time has passed but they're still active
    const sent = withReminder.filter(t => {
      const reminderTime = new Date(t.dueDate).getTime() - (Number(t.reminder) * 60000);
      return reminderTime <= Date.now() && !t.completed;
    });

    fillList('overdue-list', overdue, '⚠️', true);
    fillList('today-list', today, '📅');
    fillList('upcoming-list', upcoming, '🗓');
    fillList('sent-list', sent, '✅');
  }

  function fillList(listId, tasks, icon, isOverdue = false) {
    const ul = document.getElementById(listId);
    if (!ul) return;

    ul.innerHTML = '';

    if (tasks.length === 0) {
      const li = document.createElement('li');
      li.className = 'rem-empty';
      li.textContent = 'Nothing here.';
      ul.appendChild(li);
      return;
    }

    tasks.forEach(task => {
      const note = allNotes.find(n => n._id === task.noteId);
      const li = document.createElement('li');
      li.className = 'rem-item';

      const reminderLabel = task.reminder !== undefined && task.reminder !== ''
        ? getReminderLabel(Number(task.reminder))
        : '';

      li.innerHTML = `
        <span class="rem-item-icon">${icon}</span>
        <div>
          <div class="rem-item-task" style="${isOverdue ? 'color:#C0392B' : ''}">${escHtml(task.name)}</div>
          <div class="rem-item-detail">
            ${note ? `<strong>${escHtml(note.title)}</strong> · ` : ''}
            ${formatDate(task.dueDate)}
            ${reminderLabel ? ` · 🔔 ${reminderLabel}` : ''}
          </div>
        </div>
      `;

      ul.appendChild(li);
    });
  }

  function getReminderLabel(minutes) {
    if (minutes === 0)    return 'At due time';
    if (minutes === 10)   return '10 min before';
    if (minutes === 30)   return '30 min before';
    if (minutes === 60)   return '1 hour before';
    if (minutes === 1440) return '1 day before';
    return `${minutes} min before`;
  }

  /* ─── SCHEDULE NOTIFICATIONS ─── */
  function schedulePendingReminders() {
    if (Notification.permission !== 'granted') return;

    allTasks.forEach(task => {
      if (!task.dueDate || task.completed) return;
      if (task.reminder === undefined || task.reminder === '') return;

      const dueTime = new Date(task.dueDate).getTime();
      const reminderTime = dueTime - (Number(task.reminder) * 60000);
      const delay = reminderTime - Date.now();

      if (delay <= 0) return;

      setTimeout(() => {
        new Notification('TUDU Reminder', {
          body: `Reminder: ${task.name} at ${new Date(dueTime).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}`,
          icon: '/favicon.ico',
          tag: task._id, // Prevents duplicate notifications
        });
      }, delay);
    });
  }

  /* ─── INIT ─── */
  populateUser();
  fetchAll();

})();
