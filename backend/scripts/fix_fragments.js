const fs = require('fs');
const path = require('path');

const frontendPages = path.join(__dirname, '../../frontend/src/pages');

// 1. Payments.jsx
{
  const pPath = path.join(frontendPages, 'Payments.jsx');
  let content = fs.readFileSync(pPath, 'utf8');

  // Fix adjacent JSX in Payments.jsx
  content = content.replace(
    /(\s*\)\s*:\s*\(\s*)\r?\n?\s*<div className="payments-list">/,
    '$1<>\n        <div className="payments-list">'
  );
  content = content.replace(
    /(<Pagination[\s\S]*?className="standalone"\s*\/>\s*)\r?\n?\s*\)/,
    '$1</>\n      )'
  );

  fs.writeFileSync(pPath, content, 'utf8');
  console.log('Fixed Payments.jsx fragment');
}

// 2. Approvals.jsx
{
  const aPath = path.join(frontendPages, 'Approvals.jsx');
  let content = fs.readFileSync(aPath, 'utf8');

  content = content.replace(
    /(\s*\)\s*:\s*\(\s*)\r?\n?\s*<div className="approvals-list">/,
    '$1<>\n        <div className="approvals-list">'
  );
  content = content.replace(
    /(<Pagination[\s\S]*?className="standalone"\s*\/>\s*)\r?\n?\s*\)/,
    '$1</>\n      )'
  );

  fs.writeFileSync(aPath, content, 'utf8');
  console.log('Fixed Approvals.jsx fragment');
}

// 3. FraudRisk.jsx
{
  const fPath = path.join(frontendPages, 'FraudRisk.jsx');
  let content = fs.readFileSync(fPath, 'utf8');

  content = content.replace(
    /(\s*\)\s*:\s*\(\s*)\r?\n?\s*<div className="threats-list">/,
    '$1<>\n        <div className="threats-list">'
  );
  content = content.replace(
    /(<Pagination[\s\S]*?className="standalone"\s*\/>\s*)\r?\n?\s*\)/,
    '$1</>\n      )'
  );

  fs.writeFileSync(fPath, content, 'utf8');
  console.log('Fixed FraudRisk.jsx fragment');
}

// 4. Inbox.jsx
{
  const iPath = path.join(frontendPages, 'Inbox.jsx');
  let content = fs.readFileSync(iPath, 'utf8');

  if (!content.includes('import { Pagination }')) {
    content = content.replace(
      "import { EmptyState } from '../components/EmptyState/EmptyState';",
      "import { EmptyState } from '../components/EmptyState/EmptyState';\nimport { Pagination } from '../components/Pagination/Pagination';"
    );
  }

  if (!content.includes('currentPage, setCurrentPage')) {
    content = content.replace(
      "const [isSyncingEmail, setIsSyncingEmail] = useState(false);",
      "const [isSyncingEmail, setIsSyncingEmail] = useState(false);\n  const [currentPage, setCurrentPage] = useState(1);\n  const pageSize = 10;"
    );
  }

  content = content.replace(
    /(\s*\)\s*:\s*\(\s*)tasks\.map/,
    '$1<>\n          {tasks.slice((currentPage - 1) * pageSize, currentPage * pageSize).map'
  );

  if (!content.includes('itemLabel="inbox tasks"')) {
    content = content.replace(
      /(\s*\}\)\)\s*)\r?\n?(\s*\)\s*\r?\n?\s*<\/div>)/,
      '$1</>\n          <Pagination currentPage={currentPage} totalItems={tasks.length} pageSize={pageSize} onPageChange={setCurrentPage} itemLabel="inbox tasks" className="standalone" />\n        $2'
    );
  }

  fs.writeFileSync(iPath, content, 'utf8');
  console.log('Fixed Inbox.jsx');
}
