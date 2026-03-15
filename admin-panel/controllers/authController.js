const bcrypt = require('bcryptjs');
const db = require('../models/db');

// POST /admin/login
async function login(req, res) {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({ success: false, message: 'Username and password are required.' });
  }

  try {
    const [rows] = await db.query(
      'SELECT * FROM admin_users WHERE username = ? AND is_active = 1',
      [username.trim()]
    );

    if (rows.length === 0) {
      return res.status(401).json({ success: false, message: 'Invalid credentials.' });
    }

    const admin = rows[0];
    const match = await bcrypt.compare(password, admin.password_hash);

    if (!match) {
      return res.status(401).json({ success: false, message: 'Invalid credentials.' });
    }

    // Set session
    req.session.adminId = admin.id;
    req.session.adminName = admin.full_name;
    req.session.username = admin.username;

    return res.json({ success: true, message: 'Login successful.', name: admin.full_name });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({ success: false, message: 'Server error.' });
  }
}

// POST /admin/logout
function logout(req, res) {
  req.session.destroy(() => {
    res.json({ success: true, message: 'Logged out.' });
  });
}

// GET /admin/me
function me(req, res) {
  res.json({
    success: true,
    admin: {
      id: req.session.adminId,
      name: req.session.adminName,
      username: req.session.username
    }
  });
}

module.exports = { login, logout, me };
