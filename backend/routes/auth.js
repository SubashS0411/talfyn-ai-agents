const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');

const JWT_SECRET = process.env.JWT_SECRET || 'talfyn_super_secret_key_123!';

router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    
    if (!username || !password) {
      return res.status(401).json({ detail: 'Incorrect email or password' });
    }

    const user = await User.findOne({ email: username });
    if (!user) {
      return res.status(401).json({ detail: 'Incorrect email or password' });
    }

    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      return res.status(401).json({ detail: 'Incorrect email or password' });
    }

    const token = jwt.sign(
      { sub: user.email, role: user.role, company_id: user.company_id },
      JWT_SECRET,
      { expiresIn: '1h' }
    );

    res.json({
      access_token: token,
      token_type: 'bearer',
      role: user.role,
      company_id: user.company_id,
      name: user.name
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ detail: 'Internal server error' });
  }
});

module.exports = router;
