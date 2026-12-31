const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const Company = require('../models/Company');
const User = require('../models/User');

const authenticateToken = require('../middleware/auth');

// Get current user's company info
router.get('/me', authenticateToken, async (req, res) => {
  try {
    if (!req.user.company_id) {
      if (req.user.role === 'Super Admin') {
        return res.json({ name: 'Talfyn AI Platform', max_employees: 999 });
      }
      return res.status(404).json({ error: 'Company not found' });
    }
    const company = await Company.findById(req.user.company_id);
    if (!company) return res.status(404).json({ error: 'Company not found' });
    res.json(company);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Create an employee under a company
router.post('/employees', authenticateToken, authenticateToken.requireAdmin, async (req, res) => {
  try {
    const { name, email, password } = req.body;
    const company_id = req.user.company_id;
    
    const company = await Company.findById(company_id);
    if (!company) return res.status(404).json({ error: 'Company not found' });

    // Count current employees
    const currentEmployees = await User.countDocuments({ company_id, role: 'Employee' });
    
    if (currentEmployees >= company.max_employees) {
      return res.status(400).json({ error: `Cannot exceed maximum of ${company.max_employees} employees for this company.` });
    }

    const existingUser = await User.findOne({ email });
    if (existingUser) return res.status(400).json({ error: 'Email already exists' });

    const hashedPassword = await bcrypt.hash(password, 10);
    const employee = new User({
      email,
      name,
      password_hash: hashedPassword,
      role: 'Employee',
      company_id
    });
    await employee.save();

    res.status(201).json({ message: 'Employee created successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// List employees for a company
router.get('/employees', authenticateToken, async (req, res) => {
  try {
    const company_id = req.user.company_id;
    const users = await User.find({ company_id }).select('-password_hash');
    const company = await Company.findById(company_id);
    
    res.json({
      employees: users,
      currentCount: users.length,
      maxCount: company ? company.max_employees : 0
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Update an employee's role
router.put('/employees/:id/role', authenticateToken, authenticateToken.requireAdmin, async (req, res) => {
  try {
    const roleAliases = new Map([
      ['employee', 'Employee'],
      ['auditor', 'Auditor'],
      ['finance manager', 'Finance Manager'],
      ['manager', 'Manager'],
      ['company admin', 'Company Admin']
    ]);
    const role = roleAliases.get(String(req.body?.role || '').trim().toLowerCase());
    if (!role) {
      return res.status(400).json({ error: 'Role must be Employee, Auditor, Finance Manager, Manager, or Company Admin.' });
    }

    const user = await User.findOne({ _id: req.params.id, company_id: req.user.company_id });
    if (!user) return res.status(404).json({ error: 'Employee not found' });
    
    user.role = role;
    await user.save();
    
    res.json({
      message: 'Role updated successfully',
      user: { id: user._id, name: user.name, email: user.email, role: user.role, company_id: user.company_id }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
