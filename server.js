/* ═══════════════════════════════════════════════════
   NotaLux — server.js
   Express server with JWT auth and JSON file storage
   Run: node server.js
   Default port: 3000
═══════════════════════════════════════════════════ */

const express    = require('express');
const path       = require('path');
const cors       = require('cors');
const authRoutes = require('./routes/auth');
const noteRoutes = require('./routes/notes');
const taskRoutes = require('./routes/tasks');
const userRoutes = require('./routes/users');

const app  = express();
const PORT = process.env.PORT || 3000;

/* ─── MIDDLEWARE ─── */
app.use(cors());
app.use(express.json());

// Serve static frontend files from /public
app.use(express.static(path.join(__dirname, 'public')));

/* ─── API ROUTES ─── */
app.use('/', authRoutes);          // POST /login, POST /signup
app.use('/notes', noteRoutes);     // GET/POST/PUT/DELETE /notes
app.use('/tasks', taskRoutes);     // GET/POST/PUT/DELETE /tasks
app.use('/users', userRoutes);     // PUT /users/profile, PUT /users/password, DELETE /users/account

/* ─── CATCH-ALL: serve index.html for frontend routing ─── */
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

/* ─── START ─── */
app.listen(PORT, () => {
  console.log(`\n✦ TUDU server running at http://localhost:${PORT}`);
  console.log(`  Open your browser and navigate to http://localhost:${PORT}\n`);
});
