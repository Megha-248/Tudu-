/* ═══════════════════════════════════════════════════
   NotaLux — models/db.js
   Simple JSON file database.
   Stores users, notes, tasks in /data/*.json
═══════════════════════════════════════════════════ */

const fs   = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', 'data');

// Ensure data directory exists
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

// File paths
const FILES = {
  users: path.join(DATA_DIR, 'users.json'),
  notes: path.join(DATA_DIR, 'notes.json'),
  tasks: path.join(DATA_DIR, 'tasks.json'),
};

// Initialize empty files if they don't exist
Object.values(FILES).forEach(file => {
  if (!fs.existsSync(file)) {
    fs.writeFileSync(file, JSON.stringify([]), 'utf8');
  }
});

/* ─── READ ─── */
function readAll(collection) {
  try {
    const raw = fs.readFileSync(FILES[collection], 'utf8');
    return JSON.parse(raw);
  } catch (e) {
    return [];
  }
}

/* ─── WRITE ─── */
function writeAll(collection, data) {
  fs.writeFileSync(FILES[collection], JSON.stringify(data, null, 2), 'utf8');
}

/* ─── GENERATE ID ─── */
function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).substr(2, 6);
}

/* ─── USERS ─── */
const Users = {
  findAll: () => readAll('users'),

  findById: (id) => readAll('users').find(u => u._id === id),

  findByEmail: (email) => readAll('users').find(u => u.email.toLowerCase() === email.toLowerCase()),

  create: (data) => {
    const users = readAll('users');
    const user = {
      _id: generateId(),
      name: data.name,
      email: data.email.toLowerCase(),
      password: data.password, // should be pre-hashed
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    users.push(user);
    writeAll('users', users);
    return user;
  },

  update: (id, updates) => {
    const users = readAll('users');
    const idx = users.findIndex(u => u._id === id);
    if (idx === -1) return null;
    users[idx] = { ...users[idx], ...updates, updatedAt: new Date().toISOString() };
    writeAll('users', users);
    return users[idx];
  },

  delete: (id) => {
    let users = readAll('users');
    const exists = users.some(u => u._id === id);
    if (!exists) return false;
    users = users.filter(u => u._id !== id);
    writeAll('users', users);
    return true;
  },
};

/* ─── NOTES ─── */
const Notes = {
  findByUser: (userId) => readAll('notes').filter(n => n.userId === userId),

  findById: (id) => readAll('notes').find(n => n._id === id),

  create: (data) => {
    const notes = readAll('notes');
    const note = {
      _id: generateId(),
      userId: data.userId,
      title: data.title,
      color: data.color || 'yellow',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    notes.push(note);
    writeAll('notes', notes);
    return note;
  },

  update: (id, updates) => {
    const notes = readAll('notes');
    const idx = notes.findIndex(n => n._id === id);
    if (idx === -1) return null;
    notes[idx] = { ...notes[idx], ...updates, updatedAt: new Date().toISOString() };
    writeAll('notes', notes);
    return notes[idx];
  },

  delete: (id) => {
    let notes = readAll('notes');
    const exists = notes.some(n => n._id === id);
    if (!exists) return false;
    notes = notes.filter(n => n._id !== id);
    writeAll('notes', notes);
    return true;
  },
};

/* ─── TASKS ─── */
const Tasks = {
  findByUser: (userId) => {
    const userNoteIds = readAll('notes')
      .filter(n => n.userId === userId)
      .map(n => n._id);
    return readAll('tasks').filter(t => userNoteIds.includes(t.noteId));
  },

  findByNote: (noteId) => readAll('tasks').filter(t => t.noteId === noteId),

  findById: (id) => readAll('tasks').find(t => t._id === id),

  create: (data) => {
    const tasks = readAll('tasks');
    const task = {
      _id: generateId(),
      noteId: data.noteId,
      name: data.name,
      completed: false,
      priority: data.priority || 'normal',
      dueDate: data.dueDate || null,
      reminder: data.reminder !== undefined ? data.reminder : '',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    tasks.push(task);
    writeAll('tasks', tasks);
    return task;
  },

  update: (id, updates) => {
    const tasks = readAll('tasks');
    const idx = tasks.findIndex(t => t._id === id);
    if (idx === -1) return null;
    tasks[idx] = { ...tasks[idx], ...updates, updatedAt: new Date().toISOString() };
    writeAll('tasks', tasks);
    return tasks[idx];
  },

  delete: (id) => {
    let tasks = readAll('tasks');
    const exists = tasks.some(t => t._id === id);
    if (!exists) return false;
    tasks = tasks.filter(t => t._id !== id);
    writeAll('tasks', tasks);
    return true;
  },

  deleteByNote: (noteId) => {
    let tasks = readAll('tasks');
    tasks = tasks.filter(t => t.noteId !== noteId);
    writeAll('tasks', tasks);
  },

  deleteByUser: (userId) => {
    const userNoteIds = readAll('notes')
      .filter(n => n.userId === userId)
      .map(n => n._id);
    let tasks = readAll('tasks');
    tasks = tasks.filter(t => !userNoteIds.includes(t.noteId));
    writeAll('tasks', tasks);
  },
};

module.exports = { Users, Notes, Tasks };
