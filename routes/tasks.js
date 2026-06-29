/* ═══════════════════════════════════════════════════
   NotaLux — routes/tasks.js
   GET    /tasks        — all tasks for current user
   POST   /tasks        — create a task in a note
   PUT    /tasks/:id    — update a task
   DELETE /tasks/:id    — delete a task
═══════════════════════════════════════════════════ */

const express = require('express');
const { Tasks, Notes } = require('../models/db');
const { authMiddleware } = require('../middleware/auth');

const router = express.Router();

router.use(authMiddleware);

/* ─── GET ALL TASKS ─── */
router.get('/', (req, res) => {
  try {
    const tasks = Tasks.findByUser(req.userId);
    // Sort: incomplete first, then by creation date
    tasks.sort((a, b) => {
      if (a.completed !== b.completed) return a.completed ? 1 : -1;
      return new Date(b.createdAt) - new Date(a.createdAt);
    });
    res.json(tasks);
  } catch (err) {
    console.error('Get tasks error:', err);
    res.status(500).json({ error: 'Failed to fetch tasks.' });
  }
});

/* ─── CREATE TASK ─── */
router.post('/', (req, res) => {
  try {
    const { name, noteId, priority, dueDate, reminder } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ error: 'Task name is required.' });
    }

    if (!noteId) {
      return res.status(400).json({ error: 'Collection (noteId) is required.' });
    }

    // Verify the note belongs to this user
    const note = Notes.findById(noteId);
    if (!note) return res.status(404).json({ error: 'Collection not found.' });
    if (note.userId !== req.userId) return res.status(403).json({ error: 'Access denied.' });

    const validPriorities = ['low', 'normal', 'high'];
    const task = Tasks.create({
      noteId,
      name: name.trim(),
      priority: validPriorities.includes(priority) ? priority : 'normal',
      dueDate: dueDate || null,
      reminder: reminder !== undefined ? reminder : '',
    });

    res.status(201).json(task);
  } catch (err) {
    console.error('Create task error:', err);
    res.status(500).json({ error: 'Failed to create task.' });
  }
});

/* ─── UPDATE TASK ─── */
router.put('/:id', (req, res) => {
  try {
    const task = Tasks.findById(req.params.id);
    if (!task) return res.status(404).json({ error: 'Task not found.' });

    // Verify ownership via note
    const note = Notes.findById(task.noteId);
    if (!note || note.userId !== req.userId) return res.status(403).json({ error: 'Access denied.' });

    const { name, completed, priority, dueDate, reminder } = req.body;
    const updates = {};

    if (name !== undefined) updates.name = name.trim();
    if (completed !== undefined) updates.completed = Boolean(completed);
    if (priority !== undefined) {
      const validPriorities = ['low', 'normal', 'high'];
      updates.priority = validPriorities.includes(priority) ? priority : task.priority;
    }
    if (dueDate !== undefined) updates.dueDate = dueDate;
    if (reminder !== undefined) updates.reminder = reminder;

    const updated = Tasks.update(req.params.id, updates);
    res.json(updated);
  } catch (err) {
    console.error('Update task error:', err);
    res.status(500).json({ error: 'Failed to update task.' });
  }
});

/* ─── DELETE TASK ─── */
router.delete('/:id', (req, res) => {
  try {
    const task = Tasks.findById(req.params.id);
    if (!task) return res.status(404).json({ error: 'Task not found.' });

    const note = Notes.findById(task.noteId);
    if (!note || note.userId !== req.userId) return res.status(403).json({ error: 'Access denied.' });

    Tasks.delete(req.params.id);
    res.json({ message: 'Task deleted.' });
  } catch (err) {
    console.error('Delete task error:', err);
    res.status(500).json({ error: 'Failed to delete task.' });
  }
});

module.exports = router;
