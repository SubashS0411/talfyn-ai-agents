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

module.exports = authenticateToken;
