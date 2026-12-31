const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'talfyn_super_secret_key_123!';

const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Access denied. No token provided.' });
  }

  jwt.verify(token, JWT_SECRET, (err, decoded) => {
    if (err) {
      console.warn('[auth] Token invalid or expired (' + err.message + ')');
      return res.status(401).json({ error: 'Invalid or expired token.', expired: err.name === 'TokenExpiredError' });
    }
    
    // Attach the decoded user payload to the request
    req.user = decoded;
    
    // In Talfyn AI, users must belong to a company to do company operations
    // (Except Super Admin who doesn't have a company)
    if (req.user.role !== 'Super Admin' && !req.user.company_id) {
        console.error('User does not belong to a company:', req.user);
        return res.status(403).json({ error: 'User does not belong to a company.' });
    }
    
    next();
  });
};

/**
 * Role-Based Access Control (RBAC) middleware generator.
 * Super Admin always has full bypass.
 */
const requireRole = (...allowedRoles) => (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  if (req.user.role === 'Super Admin') return next();

  const userRole = (req.user.role || '').toLowerCase();
  const isAllowed = allowedRoles.some(r => r.toLowerCase() === userRole);

  if (!isAllowed) {
    return res.status(403).json({
      error: `Access denied: Insufficient permissions. Role '${req.user.role}' is not authorized. Required: ${allowedRoles.join(', ')}.`
    });
  }
  next();
};

// Convenience helpers
authenticateToken.requireRole = requireRole;
authenticateToken.requireManagerOrAdmin = requireRole('Super Admin', 'Admin', 'Company Admin', 'company_admin', 'Finance Manager', 'Manager');
authenticateToken.requireAdmin = requireRole('Super Admin', 'Admin', 'Company Admin', 'company_admin');
authenticateToken.requireFinance = requireRole('Super Admin', 'Admin', 'Company Admin', 'company_admin', 'Finance Manager');

module.exports = authenticateToken;
module.exports.authenticateToken = authenticateToken;
module.exports.requireRole = requireRole;
module.exports.requireManagerOrAdmin = authenticateToken.requireManagerOrAdmin;
module.exports.requireAdmin = authenticateToken.requireAdmin;
module.exports.requireFinance = authenticateToken.requireFinance;
