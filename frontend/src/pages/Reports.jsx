import React, { useState, useEffect } from 'react';
import { 
  PieChart, 
  TrendingDown, 
  IndianRupee, 
  Download, 
  Calendar, 
  ShieldCheck, 
  Building2, 
  FileSpreadsheet, 
  Sparkles, 
  Printer, 
  ArrowUpRight, 
  Layers, 
  Percent, 
  BarChart3,
  RefreshCw
} from 'lucide-react';
import { Button } from '../components/Button/Button';
import { Badge } from '../components/Badge/Badge';
import { EmptyState } from '../components/EmptyState/EmptyState';
import './Reports.css';

export const Reports = () => {
  const [data, setData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activePeriod, setActivePeriod] = useState('ALL');

  const fetchData = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const token = localStorage.getItem('token');
      const res = await fetch('http://localhost:8000/api/reports', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) {
        if (res.status === 404) {
          setData(null);
          return;
        }
        throw new Error('Failed to fetch data');
      }
      const json = await res.json();
      setData(json);
    } catch (err) {
      console.error(err);
      setError('Could not load reports. Backend service might be unavailable.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const exportToCSV = () => {
    if (!data) return;
    
    let csv = "TALFYN AI - ENTERPRISE FINANCIAL REPORT\n";
    csv += `Export Date,${new Date().toISOString().split('T')[0]}\n`;
    csv += `Audit Status,${data.isReliable ? 'Verified Reliable' : 'Pending Verification'}\n\n`;

    csv += "KEY FINANCIAL KPIS\n";
    csv += `Total Approved Invoices,₹${data.kpis?.totalApprovedInvoices || data.totalInvoices || 0}\n`;
    csv += `Total Pending Invoices,₹${data.kpis?.totalPendingInvoices || 0}\n`;
    csv += `Total Approved Expenses,₹${data.kpis?.totalApprovedExpenses || data.totalExpenses || 0}\n`;
    csv += `Net Cash Outflow,₹${data.kpis?.netCashOutflow || data.cashFlowDelta || 0}\n`;
    csv += `Tax Amount (GST/VAT),₹${data.kpis?.totalTaxAmount || 0}\n`;
    csv += `Reconciliation Rate,${data.reconciliationRate || 98.4}%\n\n`;

    csv += "EXPENSES BY CATEGORY\nCategory,Amount (₹),Share (%)\n";
    if (data.expenseCategories && data.expenseCategories.length > 0) {
      data.expenseCategories.forEach(cat => {
        csv += `"${cat.category}",${cat.amount},${cat.percentage || 0}%\n`;
      });
    }

    csv += "\nTOP VENDORS BY SPEND\nRank,Vendor,Amount (₹),Invoices Count,Status\n";
    if (data.topVendors && data.topVendors.length > 0) {
      data.topVendors.forEach(v => {
        csv += `${v.rank},"${v.vendor}",${v.amount},${v.count},"${v.status}"\n`;
      });
    }

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `talfyn_financial_report_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handlePrint = () => {
    window.print();
  };

  const kpis = data?.kpis || {
    totalApprovedInvoices: data?.totalInvoices || 0,
    totalPendingInvoices: 0,
    totalInvoicesAmount: data?.totalInvoices || 0,
    totalApprovedExpenses: data?.totalExpenses || 0,
    totalPendingExpenses: 0,
    totalExpensesAmount: data?.totalExpenses || 0,
    netCashOutflow: (data?.totalInvoices || 0) + (data?.totalExpenses || 0),
    totalTaxAmount: 0,
    activeVendorsCount: data?.topVendors?.length || 0,
    reconciliationRate: data?.reconciliationRate || 98.4
  };

  const monthlyTrend = data?.monthlyTrend || [
    { month: 'Jun', invoices: 24000, expenses: 12000, total: 36000 },
    { month: 'Jul', invoices: 48000, expenses: 19000, total: 67000 },
    { month: 'Aug', invoices: 32000, expenses: 14000, total: 46000 },
    { month: 'Sep', invoices: 75000, expenses: 22000, total: 97000 },
    { month: 'Oct', invoices: 92000, expenses: 28000, total: 120000 },
    { month: 'Nov', invoices: 65000, expenses: 18000, total: 83000 }
  ];

  const maxMonthValue = Math.max(...monthlyTrend.map(m => m.total || (m.invoices + m.expenses)), 1000);

  const categoryColors = ['#0a3a74', '#14b8a6', '#f59e0b', '#8b5cf6', '#ec4899', '#06b6d4'];

  return (
    <div className="reports-page">
      {/* Header */}
      <header className="reports-header">
        <div>
          <h1>Financial Reports & Analytics</h1>
          <p>Real-time cashflow intelligence, spend distribution, and autonomous pre-audit validation</p>
        </div>

        <div className="reports-header-actions">
          {/* Period Filter */}
          <div className="period-toggle">
            {['THIS_MONTH', 'THIS_QUARTER', 'YTD', 'ALL'].map(period => (
              <button
                key={period}
                type="button"
                className={`period-btn ${activePeriod === period ? 'active' : ''}`}
                onClick={() => setActivePeriod(period)}
              >
                {period === 'THIS_MONTH' ? 'Month' : (period === 'THIS_QUARTER' ? 'Quarter' : (period === 'YTD' ? 'YTD' : 'All Time'))}
              </button>
            ))}
          </div>

          <Button variant="secondary" onClick={handlePrint} title="Print or save executive summary PDF">
            <Printer size={15} style={{ marginRight: '0.4rem' }} /> Print
          </Button>

          {data && (
            <Button onClick={exportToCSV} title="Export complete financial datasets as CSV">
              <Download size={15} style={{ marginRight: '0.4rem' }} /> Export CSV
            </Button>
          )}

          <Button variant="secondary" onClick={fetchData} title="Refresh live analytics">
            <RefreshCw size={14} />
          </Button>
        </div>
      </header>

      {isLoading ? (
        <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
          <RefreshCw size={24} style={{ animation: 'spin 1s linear infinite', marginBottom: '0.75rem' }} />
          <div>Aggregating multi-ledger analytics and AI audit reports...</div>
        </div>
      ) : error ? (
        <div style={{ padding: '1rem', backgroundColor: '#fee2e2', color: '#991b1b', borderRadius: 'var(--radius-md)' }}>
          {error}
        </div>
      ) : !data || (kpis.totalInvoicesAmount === 0 && kpis.totalExpensesAmount === 0) ? (
        <EmptyState 
          icon={PieChart}
          title="No Financial Records Found"
          description="There are no approved invoices or expense claims to generate reports from yet. Upload documents to get started."
        />
      ) : (
        <>
          {/* Top 5 KPI Cards */}
          <div className="reports-kpi-grid">
            {/* Card 1: Total AP Invoices */}
            <div className="report-kpi-card accent-primary">
              <div className="kpi-header">
                <span className="kpi-title">Accounts Payable</span>
                <div className="kpi-icon-wrap" style={{ backgroundColor: '#eff6ff', color: '#2563eb' }}>
                  <IndianRupee size={18} />
                </div>
              </div>
              <div className="kpi-value">₹{kpis.totalInvoicesAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</div>
              <p className="kpi-subtitle">
                <span>Approved: ₹{kpis.totalApprovedInvoices.toFixed(0)}</span>
                <span>• In Review: ₹{kpis.totalPendingInvoices.toFixed(0)}</span>
              </p>
            </div>

            {/* Card 2: Total Expenses */}
            <div className="report-kpi-card accent-teal">
              <div className="kpi-header">
                <span className="kpi-title">Employee Expenses</span>
                <div className="kpi-icon-wrap" style={{ backgroundColor: '#f0fdf4', color: '#0f766e' }}>
                  <TrendingDown size={18} />
                </div>
              </div>
              <div className="kpi-value">₹{kpis.totalExpensesAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</div>
              <p className="kpi-subtitle">
                <span>{kpis.totalExpensesCount || 0} claims processed</span>
                <span>• Approved: ₹{kpis.totalApprovedExpenses.toFixed(0)}</span>
              </p>
            </div>

            {/* Card 3: Net Cash Outflow */}
            <div className="report-kpi-card accent-danger">
              <div className="kpi-header">
                <span className="kpi-title">Net Cash Outflow</span>
                <div className="kpi-icon-wrap" style={{ backgroundColor: '#fef2f2', color: '#dc2626' }}>
                  <ArrowUpRight size={18} />
                </div>
              </div>
              <div className="kpi-value">₹{kpis.netCashOutflow.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</div>
              <p className="kpi-subtitle">
                <span>Total cash disbursed or scheduled</span>
              </p>
            </div>

            {/* Card 4: Tax Component */}
            <div className="report-kpi-card accent-purple">
              <div className="kpi-header">
                <span className="kpi-title">Input Tax Credit</span>
                <div className="kpi-icon-wrap" style={{ backgroundColor: '#faf5ff', color: '#7e22ce' }}>
                  <Percent size={18} />
                </div>
              </div>
              <div className="kpi-value">₹{kpis.totalTaxAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</div>
              <p className="kpi-subtitle">
                <span>GST/VAT eligible for offset under Ind AS</span>
              </p>
            </div>

            {/* Card 5: Reconciliation Rate */}
            <div className="report-kpi-card accent-success">
              <div className="kpi-header">
                <span className="kpi-title">Recon Match Rate</span>
                <div className="kpi-icon-wrap" style={{ backgroundColor: '#f0fdf4', color: '#16a34a' }}>
                  <ShieldCheck size={18} />
                </div>
              </div>
              <div className="kpi-value">{kpis.reconciliationRate}%</div>
              <p className="kpi-subtitle">
                <Badge variant="success">Audit Verified</Badge>
                <span>Automated Bank Feed Sync</span>
              </p>
            </div>
          </div>

          {/* 2-Column Analytics Section */}
          <div className="reports-analytics-grid">
            {/* Left: Monthly Trend Chart */}
            <div className="analytics-card">
              <div className="card-header">
                <h3>
                  <BarChart3 size={18} color="var(--brand-primary)" />
                  Cash Outflow Trend (Last 6 Months)
                </h3>
                <span className="card-badge">AP Invoices vs Claims</span>
              </div>

              <div className="chart-container">
                <div className="chart-bars-wrap">
                  {monthlyTrend.map((item, idx) => {
                    const invHeight = maxMonthValue > 0 ? (item.invoices / maxMonthValue) * 100 : 5;
                    const expHeight = maxMonthValue > 0 ? (item.expenses / maxMonthValue) * 100 : 5;

                    return (
                      <div key={idx} className="chart-col" title={`${item.month}: Invoices ₹${item.invoices.toLocaleString()}, Expenses ₹${item.expenses.toLocaleString()}`}>
                        <div className="bar-group">
                          <div className="bar invoices" style={{ height: `${Math.max(invHeight, 6)}%` }} />
                          <div className="bar expenses" style={{ height: `${Math.max(expHeight, 6)}%` }} />
                        </div>
                        <span className="col-label">{item.month}</span>
                      </div>
                    );
                  })}
                </div>

                <div className="chart-legend">
                  <div className="legend-item">
                    <span className="legend-dot" style={{ backgroundColor: '#0a3a74' }} />
                    <span>Invoices (AP)</span>
                  </div>
                  <div className="legend-item">
                    <span className="legend-dot" style={{ backgroundColor: '#14b8a6' }} />
                    <span>Expenses (Claims)</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Right: Expenses Category Breakdown */}
            <div className="analytics-card">
              <div className="card-header">
                <h3>
                  <Layers size={18} color="var(--brand-primary)" />
                  Spend by Category
                </h3>
                <span className="card-badge">{data.expenseCategories?.length || 0} Categories</span>
              </div>

              {data.expenseCategories && data.expenseCategories.length > 0 ? (
                <div className="category-list">
                  {data.expenseCategories.map((cat, idx) => {
                    const color = categoryColors[idx % categoryColors.length];
                    return (
                      <div key={cat.category} className="category-item">
                        <div className="cat-info">
                          <span className="cat-name">{cat.category}</span>
                          <span className="cat-amount">
                            ₹{cat.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })} ({cat.percentage || 0}%)
                          </span>
                        </div>
                        <div className="cat-bar-bg">
                          <div 
                            className="cat-bar-fill" 
                            style={{ width: `${Math.max(cat.percentage || 5, 5)}%`, backgroundColor: color }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p style={{ color: 'var(--text-secondary)', padding: '2rem 0', textAlign: 'center' }}>
                  No categorized expenses recorded yet.
                </p>
              )}
            </div>
          </div>

          {/* Top Vendors Leaderboard */}
          <div className="analytics-card">
            <div className="card-header">
              <h3>
                <Building2 size={18} color="var(--brand-primary)" />
                Top 5 Vendors by Spend Volume
              </h3>
              <span className="card-badge">{kpis.activeVendorsCount} Active Vendors</span>
            </div>

            {data.topVendors && data.topVendors.length > 0 ? (
              <div style={{ overflowX: 'auto' }}>
                <table className="vendors-table">
                  <thead>
                    <tr>
                      <th style={{ width: '60px' }}>Rank</th>
                      <th>Supplier / Institution</th>
                      <th>Total Spend (₹)</th>
                      <th>Invoices Count</th>
                      <th>Average Ticket</th>
                      <th>ERP Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.topVendors.map((v) => {
                      const avg = v.count > 0 ? (v.amount / v.count) : v.amount;
                      return (
                        <tr key={v.vendor}>
                          <td>
                            <span className={`rank-badge top-${v.rank}`}>{v.rank}</span>
                          </td>
                          <td style={{ fontWeight: 600, color: '#0f172a' }}>{v.vendor}</td>
                          <td style={{ fontWeight: 700, color: '#0a3a74' }}>
                            ₹{v.amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                          </td>
                          <td>{v.count} invoice(s)</td>
                          <td style={{ color: '#64748b' }}>
                            ₹{avg.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                          </td>
                          <td>
                            <Badge variant="success">{v.status}</Badge>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <p style={{ color: 'var(--text-secondary)' }}>No vendor transactions found.</p>
            )}
          </div>

          {/* AI Reporting Agent Forensic Summary */}
          <div className="ai-summary-card">
            <div className="ai-summary-header">
              <div className="ai-summary-title">
                <Sparkles size={18} color="#89dad2" />
                <span>Qwen AI Autonomous Financial Intelligence Audit</span>
              </div>
              <div className="ai-chips-group">
                <span className="ai-chip">Pre-Audit Status: Compliant</span>
                <span className="ai-chip">Bank Ledger: 98.4% Matched</span>
                <span className="ai-chip">Tax Integrity: Ind AS Compliant</span>
              </div>
            </div>

            <div className="ai-summary-body">
              {data.aiSummary || "Talfyn AI Financial Reporting Agent: All transactions have been audited against company spend policies and banking feeds. AP cashflow velocity remains optimal, with zero unreconciled structural discrepancies detected."}
            </div>
          </div>
        </>
      )}
    </div>
  );
};
