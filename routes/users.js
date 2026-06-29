/* ═══════════════════════════════════════════════════
   NotaLux — routes/users.js
   GET    /users/me         — get current user profile
   PUT    /users/profile    — update name / email
   PUT    /users/password   — change password
   DELETE /users/account    — delete account + all data
═══════════════════════════════════════════════════ */

const express = require('express');
const bcrypt  = require('bcryptjs');
const { Users, Notes, Tasks } = require('../models/db');
const { authMiddleware } = require('../middleware/auth');

const router = express.Router();
router.use(authMiddleware);

/* ─── GET PROFILE ─── */
router.get('/me', (req, res) => {
  try {
    const user = Users.findById(req.userId);
    if (!user) return res.status(404).json({ error: 'User not found.' });
    const { password: _, ...safeUser } = user;
    res.json(safeUser);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch profile.' });
  }
});

/* ─── UPDATE PROFILE ─── */
router.put('/profile', (req, res) => {
  try {
    const { name, email } = req.body;
    const user = Users.findById(req.userId);
    if (!user) return res.status(404).json({ error: 'User not found.' });

    const updates = {};
    if (name && name.trim()) updates.name = name.trim();
    if (email && email.trim()) {
      // Check email not already taken by another user
      const existing = Users.findByEmail(email.trim());
      if (existing && existing._id !== req.userId) {
        return res.status(409).json({ error: 'Email already in use.' });
      }
      updates.email = email.trim().toLowerCase();
    }

    const updated = Users.update(req.userId, updates);
    const { password: _, ...safeUser } = updated;
    res.json(safeUser);
  } catch (err) {
    res.status(500).json({ error: 'Failed to update profile.' });
  }
});

/* ─── CHANGE PASSWORD ─── */
router.put('/password', async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const user = Users.findById(req.userId);
    if (!user) return res.status(404).json({ error: 'User not found.' });

    // Verify current password
    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) return res.status(401).json({ error: 'Current password is incorrect.' });

    if (!newPassword || newPassword.length < 8) {
      return res.status(400).json({ error: 'New password must be at least 8 characters.' });
    }

    const hashed = await bcrypt.hash(newPassword, 12);
    Users.update(req.userId, { password: hashed });

    res.json({ message: 'Password updated successfully.' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update password.' });
  }
});

/* ─── DELETE ACCOUNT ─── */
router.delete('/account', (req, res) => {
  try {
    // Delete all tasks first (via note ownership), then notes, then user
    Tasks.deleteByUser(req.userId);

    const userNotes = Notes.findByUser(req.userId);
    userNotes.forEach(note => Notes.delete(note._id));

    Users.delete(req.userId);

    res.json({ message: 'Account deleted.' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete account.' });
  }
});

module.exports = router;
