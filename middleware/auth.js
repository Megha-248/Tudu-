/* ═══════════════════════════════════════════════════
   NotaLux — middleware/auth.js
   JWT token verification middleware.
   Attach req.userId to every protected route.
═══════════════════════════════════════════════════ */

const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'notalux_secret_key_change_in_production';

/**
 * authMiddleware
 * Reads Authorization: Bearer <token> header,
 * verifies it, and sets req.userId.
 * Returns 401 if missing or invalid.
 */
function authMiddleware(req, res, next) {
  const authHeader = req.headers['authorization'];

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required.' });
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.userId = decoded.userId;
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Session expired. Please log in again.' });
    }
    return res.status(401).json({ error: 'Invalid token.' });
  }
}

module.exports = { authMiddleware, JWT_SECRET };
