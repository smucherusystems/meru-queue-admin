// Middleware to protect admin routes
function requireAuth(req, res, next) {
  if (req.session && req.session.adminId) {
    return next();
  }
  // API requests get 401, page requests get redirect
  if (req.path.startsWith('/api/') || req.xhr) {
    return res.status(401).json({ success: false, message: 'Unauthorized. Please log in.' });
  }
  return res.redirect('/');
}

module.exports = { requireAuth };
