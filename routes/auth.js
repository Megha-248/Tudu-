/* ═══════════════════════════════════════════════════
   NotaLux — routes/auth.js
   POST /signup  — create a new user account
   POST /login   — authenticate and return JWT
═══════════════════════════════════════════════════ */

const express = require('express');
const bcrypt  = require('bcryptjs');
const jwt     = require('jsonwebtoken');
const { Users } = require('../models/db');
const { JWT_SECRET } = require('../middleware/auth');

const router = express.Router();

/* ─── SIGNUP ─── */
router.post('/signup', async (req, res) => {
  try {
    const { name, email, password } = req.body;

    // Validate
    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Name, email, and password are required.' });
    }

    if (password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters.' });
    }

    // Check if email already exists
    const existing = Users.findByEmail(email);
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 12);

    // Create user
    const user = Users.create({ name, email, password: hashedPassword });

    // Generate JWT (valid 30 days)
    const token = jwt.sign({ userId: user._id }, JWT_SECRET, { expiresIn: '30d' });

    // Return token + safe user object (no password)
    const safeUser = { _id: user._id, name: user.name, email: user.email, createdAt: user.createdAt };

    res.status(201).json({ token, user: safeUser });

  } catch (err) {
    console.error('Signup error:', err);
    res.status(500).json({ error: 'Server error. Please try again.' });
  }
});

/* ─── LOGIN ─── */
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    // Find user
    const user = Users.findByEmail(email);
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    // Compare password
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    // Generate JWT
    const token = jwt.sign({ userId: user._id }, JWT_SECRET, { expiresIn: '30d' });

    const safeUser = { _id: user._id, name: user.name, email: user.email, createdAt: user.createdAt };

    res.json({ token, user: safeUser });

  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Server error. Please try again.' });
  }
});

module.exports = router;
