const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Company = require('../models/Company');

const JWT_SECRET = process.env.JWT_SECRET || 'talfyn_super_secret_key_123!';

router.post('/login', async (req, res) => {
  try {
    const username = req.body.username || req.body.email;
    const { password } = req.body;
    
    if (!username || !password) {
      return res.status(401).json({ detail: 'Incorrect email or password' });
    }

    const user = await User.findOne({ email: username.toLowerCase().trim() });
    if (!user) {
      return res.status(401).json({ detail: 'Incorrect email or password' });
    }

    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      return res.status(401).json({ detail: 'Incorrect email or password' });
    }

    if (user.status && user.status.toLowerCase() !== 'active') {
      return res.status(401).json({ detail: 'Incorrect email or password' });
    }

    if (user.company_id && user.role !== 'Super Admin') {
      const company = await Company.findById(user.company_id).select('status');
      if (!company || (company.status && company.status.toLowerCase() !== 'active')) {
        return res.status(401).json({ detail: 'Incorrect email or password' });
      }
    }

    const token = jwt.sign(
      { sub: user.email, name: user.name, email: user.email, role: user.role, company_id: user.company_id },
      JWT_SECRET,
      { expiresIn: '7d' }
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

router.post('/forgot-password', async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ error: 'Email is required' });
    }
    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user) {
      // Don't leak existence, return success message
      return res.json({ message: 'If this email exists in our system, password reset instructions have been sent.' });
    }

    // Generate 6-digit recovery security code
    const resetCode = Math.floor(100000 + Math.random() * 900000).toString();
    const emailService = require('../services/emailService');

    const result = await emailService.sendPasswordResetEmail({
      to: user.email,
      recipientName: user.name || 'User',
      resetCode
    });

    res.json({
      message: 'Password reset link and security code have been sent to your email.',
      deliveryStatus: result.success ? 'dispatched' : 'pending',
      previewUrl: result.previewUrl
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
