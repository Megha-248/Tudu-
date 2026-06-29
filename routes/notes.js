/* ═══════════════════════════════════════════════════
   NotaLux — routes/notes.js
   GET    /notes        — get all notes for user
   POST   /notes        — create a new note
   PUT    /notes/:id    — update a note
   DELETE /notes/:id    — delete a note + its tasks
═══════════════════════════════════════════════════ */

const express = require('express');
const { Notes, Tasks } = require('../models/db');
const { authMiddleware } = require('../middleware/auth');

const router = express.Router();

// All routes require authentication
router.use(authMiddleware);

/* ─── GET ALL NOTES ─── */
router.get('/', (req, res) => {
  try {
    const notes = Notes.findByUser(req.userId);
    // Sort by most recently updated
    notes.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
    res.json(notes);
  } catch (err) {
    console.error('Get notes error:', err);
    res.status(500).json({ error: 'Failed to fetch notes.' });
  }
});

/* ─── CREATE NOTE ─── */
router.post('/', (req, res) => {
  try {
    const { title, color } = req.body;

    if (!title || !title.trim()) {
      return res.status(400).json({ error: 'Collection title is required.' });
    }

    const validColors = ['yellow', 'pink', 'green', 'blue', 'purple', 'orange'];
    const noteColor = validColors.includes(color) ? color : 'yellow';

    const note = Notes.create({
      userId: req.userId,
      title: title.trim(),
      color: noteColor,
    });

    res.status(201).json(note);
  } catch (err) {
    console.error('Create note error:', err);
    res.status(500).json({ error: 'Failed to create note.' });
  }
});

/* ─── UPDATE NOTE ─── */
router.put('/:id', (req, res) => {
  try {
    const note = Notes.findById(req.params.id);

    if (!note) return res.status(404).json({ error: 'Note not found.' });
    if (note.userId !== req.userId) return res.status(403).json({ error: 'Access denied.' });

    const { title, color } = req.body;
    const updates = {};

    if (title !== undefined) updates.title = title.trim();
    if (color !== undefined) {
      const validColors = ['yellow', 'pink', 'green', 'blue', 'purple', 'orange'];
      updates.color = validColors.includes(color) ? color : note.color;
    }

    const updated = Notes.update(req.params.id, updates);
    res.json(updated);
  } catch (err) {
    console.error('Update note error:', err);
    res.status(500).json({ error: 'Failed to update note.' });
  }
});

/* ─── DELETE NOTE ─── */
router.delete('/:id', (req, res) => {
  try {
    const note = Notes.findById(req.params.id);

    if (!note) return res.status(404).json({ error: 'Note not found.' });
    if (note.userId !== req.userId) return res.status(403).json({ error: 'Access denied.' });

    // Delete all tasks belonging to this note
    Tasks.deleteByNote(req.params.id);
    // Delete the note
    Notes.delete(req.params.id);

    res.json({ message: 'Collection deleted.' });
  } catch (err) {
    console.error('Delete note error:', err);
    res.status(500).json({ error: 'Failed to delete note.' });
  }
});

module.exports = router;
