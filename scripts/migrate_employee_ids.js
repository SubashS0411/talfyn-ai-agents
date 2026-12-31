const path = require('path');
const mongoose = require(path.join(__dirname, '../backend/node_modules/mongoose'));
const User = require(path.join(__dirname, '../backend/models/User'));
const Expense = require(path.join(__dirname, '../backend/models/Expense'));

(async () => {
  await mongoose.connect('mongodb://127.0.0.1:27017/talfynai');
  
  // Update Users
  await User.updateOne({ email: 'admin@talfyn.ai' }, { employeeId: 'EMP-1000' });
  await User.updateOne({ email: 'admin@acmecorp.com' }, { employeeId: 'EMP-1001' });
  await User.updateOne({ email: 'sarah.jenkins@acmecorp.com' }, { employeeId: 'EMP-1042' });
  await User.updateOne({ email: 'dave.miller@acmecorp.com' }, { employeeId: 'EMP-1015' });
  await User.updateOne({ email: 'alex.rivera@acmecorp.com' }, { employeeId: 'EMP-1088' });

  const allUsers = await User.find();
  const userMap = {};
  allUsers.forEach(u => {
    userMap[u._id.toString()] = u.employeeId || 'EMP-' + String(u._id).slice(-4).toUpperCase();
  });

  // Update Expenses
  const expenses = await Expense.find();
  for (const exp of expenses) {
    const empId = userMap[String(exp.uploadedBy)] || 'EMP-1042';
    exp.employeeId = empId;
    await exp.save();
  }

  console.log('Updated users:');
  const verifyUsers = await User.find();
  verifyUsers.forEach(u => console.log(u.email, u.employeeId));

  console.log('Updated expenses:');
  const verifyExpenses = await Expense.find();
  verifyExpenses.forEach(e => console.log(e._id, e.employeeId, e.category));
  process.exit(0);
})().catch(err => {
  console.error(err);
  process.exit(1);
});
