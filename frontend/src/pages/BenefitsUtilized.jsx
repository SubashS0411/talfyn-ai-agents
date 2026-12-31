import React, { useState, useEffect } from 'react';
import { NavLink } from 'react-router-dom';
import { 
  HeartHandshake, TrendingUp, Calendar, Users, 
  Download, Filter, Search, Award, ShieldCheck, 
  ChevronRight, BarChart3, PieChart as PieChartIcon, 
  ArrowUpRight, IndianRupee, Layers, CheckCircle2,
  Plus, Upload, FileText, CheckCircle, AlertTriangle, X, Paperclip
} from 'lucide-react';
import { Button } from '../components/Button/Button';
import { Badge } from '../components/Badge/Badge';
import { Table } from '../components/Table/Table';
import { EmptyState } from '../components/EmptyState/EmptyState';
import { Modal } from '../components/Modal/Modal';
import { showToast } from '../components/Toast/Toast';
import './BenefitsUtilized.css';

export const BenefitsUtilized = () => {
  const [analyticsData, setAnalyticsData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  // Interactive Filter States
  const [selectedMonth, setSelectedMonth] = useState('All');
  const [selectedPlanCode, setSelectedPlanCode] = useState('All');
  const [selectedEmployeeId, setSelectedEmployeeId] = useState('All');
  const [searchTerm, setSearchTerm] = useState('');
  const [hoveredBar, setHoveredBar] = useState(null);
  const [hoveredDonutSlice, setHoveredDonutSlice] = useState(null);

  // Benefit Claim Submission Modal State
  const [isClaimModalOpen, setIsClaimModalOpen] = useState(false);
  const [isSubmittingClaim, setIsSubmittingClaim] = useState(false);
  const [claimForm, setClaimForm] = useState({
    employeeId: 'EMP-1042',
    employeeName: 'Bodhi',
    planName: 'Professional Upskilling & Certification Grant',
    amount: '',
    date: new Date().toISOString().split('T')[0],
    description: ''
  });
  const [claimReceiptFile, setClaimReceiptFile] = useState(null);
  const [claimReceiptName, setClaimReceiptName] = useState('');
  const [allBenefitsPlans, setAllBenefitsPlans] = useState([]);

  const fetchAnalytics = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const token = localStorage.getItem('token') || localStorage.getItem('talfyn_token');
      
      const res = await fetch('http://localhost:8000/api/benefits-utilized', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      if (!res.ok) throw new Error('Failed to load benefits utilization data');
      const data = await res.json();
      setAnalyticsData(data);
    } catch (err) {
      console.error(err);
      setError('Could not load benefits analytics. Backend service might be unavailable.');
    } finally {
      setIsLoading(false);
    }
  };

  const fetchPlans = async () => {
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('talfyn_token');
      const res = await fetch('http://localhost:8000/api/knowledge/benefits-plans', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setAllBenefitsPlans(data);
        if (data.length > 0 && !claimForm.planName) {
          setClaimForm(prev => ({ ...prev, planName: data[0].name }));
        }
      }
    } catch (e) {
      console.warn('Could not fetch benefits plans:', e.message);
    }
  };

  useEffect(() => {
    fetchAnalytics();
    fetchPlans();
  }, []);

  const handleSubmitBenefitClaim = async (e) => {
    e.preventDefault();
    if (!claimForm.employeeId.trim()) {
      showToast('error', 'Employee ID Required', 'Please provide a valid Employee ID (e.g. EMP-1042).');
      return;
    }
    if (!claimForm.amount || parseFloat(claimForm.amount) <= 0) {
      showToast('error', 'Valid Amount Required', 'Please enter a valid claim amount in ₹.');
      return;
    }
    if (!claimReceiptFile) {
      showToast('error', 'Receipt / Invoice Required', 'Please attach an official payment receipt or invoice document for automated verification.');
      return;
    }

    setIsSubmittingClaim(true);
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('talfyn_token');
      const formData = new FormData();
      formData.append('employeeId', claimForm.employeeId.trim());
      if (claimForm.employeeName) {
        formData.append('employeeName', claimForm.employeeName.trim());
      }
      formData.append('category', claimForm.planName || 'Professional Upskilling & Certification Grant');
      formData.append('amount', claimForm.amount);
      formData.append('date', claimForm.date);
      formData.append('description', claimForm.description || claimForm.planName);
      formData.append('isBenefitClaim', 'true');
      formData.append('receipt', claimReceiptFile);

      const res = await fetch('http://localhost:8000/api/benefits-utilized/claim', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        },
        body: formData
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to submit benefit claim');
      }

      if (data.verified || data.claim?.status === 'approved') {
        showToast('success', 'Benefit Claim Approved!', `Verified Employee ID ${claimForm.employeeId}. ₹${Number(claimForm.amount).toLocaleString('en-IN')} approved under "${claimForm.planName}".`);
      } else {
        showToast('warning', 'Claim Submitted for Review', data.message || 'Benefit claim flagged for manager review.');
      }

      setIsClaimModalOpen(false);
      setClaimForm(prev => ({
        ...prev,
        amount: '',
        description: ''
      }));
      setClaimReceiptFile(null);
      setClaimReceiptName('');
      
      // Refresh telemetry so the new claim immediately appears in KPIs and tables
      fetchAnalytics();
    } catch (err) {
      showToast('error', 'Claim Submission Failed', err.message);
    } finally {
      setIsSubmittingClaim(false);
    }
  };

  const exportToCSV = () => {
    if (!analyticsData) return;
    const { claims, kpis } = analyticsData;

    let csv = `Benefits Utilization Report 2026\n`;
    csv += `Generated At,${new Date().toISOString()}\n`;
    csv += `Total Utilized,INR ${kpis.totalUtilized}\n`;
    csv += `Monthly Average,INR ${kpis.monthlyAverage}\n\n`;

    csv += `Claim ID,Date,Month,Employee ID,Employee Name,Role,Benefit Plan,Description,Amount (INR),Status\n`;
    claims.forEach(c => {
      csv += `"${c.id}","${c.date}","${c.month}","${c.employeeId}","${c.employeeName}","${c.employeeRole}","${c.planName}","${c.item}",${c.amount},"${c.status}"\n`;
    });

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `benefits_utilized_report_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (isLoading) {
    return (
      <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
        <HeartHandshake size={36} className="animate-pulse" style={{ margin: '0 auto 1rem auto', color: 'var(--brand-primary)' }} />
        <h3 style={{ fontSize: '1.1rem', fontWeight: 600, color: '#0f172a' }}>Loading Benefits Utilization Telemetry...</h3>
        <p style={{ fontSize: '0.875rem' }}>Computing monthwise consumption, budget allocations, and employee usage graphs.</p>
      </div>
    );
  }

  if (error || !analyticsData) {
    return (
      <div style={{ padding: '1.5rem', backgroundColor: '#fee2e2', color: '#991b1b', borderRadius: '12px' }}>
        <strong>Error:</strong> {error || 'No analytics data available'}
      </div>
    );
  }

  const { kpis, monthlyTrends, planDistribution, employeeUtilization, claims } = analyticsData;

  // Filter Claims by selections
  const filteredClaims = claims.filter(c => {
    if (selectedMonth !== 'All' && c.month !== selectedMonth) return false;
    if (selectedPlanCode !== 'All' && c.planCode !== selectedPlanCode) return false;
    if (selectedEmployeeId !== 'All' && c.employeeId !== selectedEmployeeId) return false;
    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase();
      const matchesId = c.employeeId.toLowerCase().includes(term);
      const matchesName = c.employeeName.toLowerCase().includes(term);
      const matchesPlan = c.planName.toLowerCase().includes(term);
      const matchesItem = c.item.toLowerCase().includes(term);
      if (!matchesId && !matchesName && !matchesPlan && !matchesItem) return false;
    }
    return true;
  });

  // Table Columns for Claims
  const tableColumns = [
    { 
      header: 'Claim ID', 
      accessor: 'id',
      render: (row) => <span style={{ fontFamily: 'monospace', fontWeight: 600, color: '#0284c7' }}>{row.id}</span>
    },
    { 
      header: 'Month & Date', 
      render: (row) => (
        <div>
          <span style={{ fontWeight: 600, color: '#0f172a' }}>{row.month}</span>
          <span style={{ fontSize: '0.75rem', color: '#64748b', display: 'block' }}>{row.date}</span>
        </div>
      )
    },
    { 
      header: 'Employee ID', 
      accessor: 'employeeId',
      render: (row) => (
        <span style={{ fontFamily: 'monospace', fontWeight: 700, padding: '2px 8px', borderRadius: '4px', backgroundColor: '#f1f5f9', border: '1px solid #cbd5e1', fontSize: '0.8rem' }}>
          {row.employeeId}
        </span>
      )
    },
    { header: 'Employee', accessor: 'employeeName' },
    { 
      header: 'Benefit Plan', 
      render: (row) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: row.color }}></span>
          <span style={{ fontWeight: 500, fontSize: '0.85rem' }}>{row.planName}</span>
        </div>
      )
    },
    { header: 'Item / Claim Description', accessor: 'item' },
    { 
      header: 'Amount', 
      render: (row) => <strong style={{ color: '#0f172a' }}>₹{row.amount.toLocaleString('en-IN')}</strong>
    },
    { 
      header: 'Status', 
      render: (row) => <Badge variant="success">✓ {row.status}</Badge> 
    }
  ];

  // SVG Chart Calculations for Monthwise Bar Chart
  const svgWidth = 720;
  const svgHeight = 260;
  const margin = { top: 35, right: 25, bottom: 40, left: 55 };
  const chartW = svgWidth - margin.left - margin.right;
  const chartH = svgHeight - margin.top - margin.bottom;
  const maxBarValue = 60000;
  const stepW = chartW / monthlyTrends.length;
  const barWidth = 34;

  // Donut Chart Math
  const donutRadius = 60;
  const donutCircumference = 2 * Math.PI * donutRadius;
  let accumulatedPercent = 0;

  return (
    <div className="benefits-utilized-container">

      {/* ─── PAGE HEADER & EXPORT ACTIONS ─────────────────────────────── */}
      <header className="benefits-header">
        <div className="benefits-title-group">
          <h1>
            <HeartHandshake size={28} color="#0284c7" />
            Benefits Utilized
            <span style={{ fontSize: '0.72rem', backgroundColor: '#e0f2fe', color: '#0369a1', padding: '3px 10px', borderRadius: '14px', fontWeight: 600 }}>
              2026 Fiscal Analytics
            </span>
          </h1>
          <p>
            Interactive monthwise employee benefit consumption, allowance caps, plan distribution, and employee usage metrics.
          </p>
        </div>

        <div className="benefits-header-actions">
          <NavLink 
            to="/escalations" 
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.45rem',
              backgroundColor: '#fffbeb',
              border: '1px solid #fde68a',
              color: '#b45309',
              padding: '0.45rem 0.9rem',
              borderRadius: 'var(--radius-md)',
              fontSize: '0.85rem',
              fontWeight: 600,
              textDecoration: 'none'
            }}
          >
            <AlertTriangle size={15} color="#d97706" /> View Escalations
          </NavLink>
          <Button id="submit-benefit-claim-btn" onClick={() => setIsClaimModalOpen(true)} variant="primary">
            <Plus size={16} style={{ marginRight: '0.4rem' }} /> Submit Benefit Claim
          </Button>
          <Button onClick={exportToCSV} variant="secondary">
            <Download size={16} style={{ marginRight: '0.4rem' }} /> Export CSV Report
          </Button>
        </div>
      </header>

      {/* ─── 4 TOP TELEMETRY KPI CARDS ─────────────────────────────────── */}
      <div className="benefits-kpi-grid">
        {/* KPI 1 */}
        <div className="benefits-kpi-card" style={{ '--card-accent': '#0284c7' }}>
          <div className="kpi-header">
            <span>Total Benefits Utilized</span>
            <div className="kpi-icon-badge" style={{ backgroundColor: '#e0f2fe', color: '#0284c7' }}>
              <IndianRupee size={18} />
            </div>
          </div>
          <div className="kpi-value">₹{kpis.totalUtilized.toLocaleString('en-IN')}</div>
          <div className="kpi-subtext">
            <span>{kpis.overallBudgetAbsorption}% of ₹{kpis.annualCompanyBudget.toLocaleString('en-IN')} annual budget cap</span>
          </div>
          <div className="kpi-progress-bar">
            <div 
              className="kpi-progress-fill" 
              style={{ width: `${kpis.overallBudgetAbsorption}%`, background: 'linear-gradient(90deg, #0284c7 0%, #38bdf8 100%)' }}
            ></div>
          </div>
        </div>

        {/* KPI 2 */}
        <div className="benefits-kpi-card" style={{ '--card-accent': '#10b981' }}>
          <div className="kpi-header">
            <span>Monthly Average Spend</span>
            <div className="kpi-icon-badge" style={{ backgroundColor: '#dcfce7', color: '#15803d' }}>
              <Calendar size={18} />
            </div>
          </div>
          <div className="kpi-value">₹{kpis.monthlyAverage.toLocaleString('en-IN')}</div>
          <div className="kpi-subtext">
            <span>Across 11 active operating months</span>
          </div>
          <div className="kpi-progress-bar">
            <div 
              className="kpi-progress-fill" 
              style={{ width: '68%', background: 'linear-gradient(90deg, #10b981 0%, #34d399 100%)' }}
            ></div>
          </div>
        </div>

        {/* KPI 3 */}
        <div className="benefits-kpi-card" style={{ '--card-accent': '#8b5cf6' }}>
          <div className="kpi-header">
            <span>Claimant Participation</span>
            <div className="kpi-icon-badge" style={{ backgroundColor: '#ede9fe', color: '#7c3aed' }}>
              <Users size={18} />
            </div>
          </div>
          <div className="kpi-value">
            {kpis.participatingEmployees} / {kpis.activeEmployees}
          </div>
          <div className="kpi-subtext">
            <span>{Math.round((kpis.participatingEmployees / kpis.activeEmployees) * 100)}% workforce active benefit utilization</span>
          </div>
          <div className="kpi-progress-bar">
            <div 
              className="kpi-progress-fill" 
              style={{ width: `${(kpis.participatingEmployees / kpis.activeEmployees) * 100}%`, background: 'linear-gradient(90deg, #8b5cf6 0%, #a78bfa 100%)' }}
            ></div>
          </div>
        </div>

        {/* KPI 4 */}
        <div className="benefits-kpi-card" style={{ '--card-accent': '#ec4899' }}>
          <div className="kpi-header">
            <span>Leading Benefit Plan</span>
            <div className="kpi-icon-badge" style={{ backgroundColor: '#fce7f3', color: '#db2777' }}>
              <Award size={18} />
            </div>
          </div>
          <div className="kpi-value" style={{ fontSize: '1.25rem', marginTop: '0.4rem', textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }} title={kpis.mostUtilizedPlan}>
            {kpis.mostUtilizedPlan}
          </div>
          <div className="kpi-subtext">
            <span>Highest employee adoption & allowance share</span>
          </div>
          <div className="kpi-progress-bar">
            <div 
              className="kpi-progress-fill" 
              style={{ width: '85%', background: 'linear-gradient(90deg, #ec4899 0%, #f472b6 100%)' }}
            ></div>
          </div>
        </div>
      </div>

      {/* ─── GRAPH COMPONENTS SECTION (DUAL GRID) ────────────────────────── */}
      <div className="benefits-charts-grid">
        
        {/* GRAPH COMPONENT 1: MONTHWISE UTILIZATION & BUDGET THRESHOLD (BAR GRAPH) */}
        <div className="chart-card">
          <div className="chart-card-header">
            <div>
              <h2 className="chart-card-title">
                <BarChart3 size={18} color="#0284c7" />
                Monthwise Benefits Expenditure & Cap (2026)
              </h2>
              <div className="chart-card-subtitle">
                Compare actual month-on-month employee benefit claims against the ₹55,000 monthly allocation benchmark.
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', fontSize: '0.78rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                <span style={{ width: '12px', height: '12px', borderRadius: '3px', background: 'linear-gradient(180deg, #0284c7 0%, #2563eb 100%)' }}></span>
                <span style={{ color: '#475569' }}>Utilized Spend</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                <span style={{ width: '14px', height: '2px', borderTop: '2px dashed #94a3b8' }}></span>
                <span style={{ color: '#64748b' }}>Cap (₹55k)</span>
              </div>
            </div>
          </div>

          <div className="svg-bar-chart-wrapper">
            <svg 
              id="monthwise-benefits-svg"
              viewBox={`0 0 ${svgWidth} ${svgHeight}`} 
              style={{ width: '100%', height: 'auto', display: 'block' }}
            >
              <defs>
                <linearGradient id="monthBarGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#0284c7" />
                  <stop offset="100%" stopColor="#2563eb" />
                </linearGradient>
                <linearGradient id="selectedBarGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#38bdf8" />
                  <stop offset="100%" stopColor="#0284c7" />
                </linearGradient>
                <linearGradient id="hoverBarGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#60a5fa" />
                  <stop offset="100%" stopColor="#1d4ed8" />
                </linearGradient>
              </defs>

              {/* Grid Lines */}
              {[15000, 30000, 45000, 60000].map(val => {
                const y = margin.top + chartH - (val / maxBarValue) * chartH;
                return (
                  <g key={val}>
                    <line 
                      x1={margin.left} 
                      y1={y} 
                      x2={svgWidth - margin.right} 
                      y2={y} 
                      stroke="#f1f5f9" 
                      strokeWidth="1" 
                    />
                    <text 
                      x={margin.left - 8} 
                      y={y + 4} 
                      textAnchor="end" 
                      fontSize="10" 
                      fill="#94a3b8" 
                      fontFamily="sans-serif"
                    >
                      ₹{val / 1000}k
                    </text>
                  </g>
                );
              })}

              {/* Budget Cap Reference Line (₹55,000) */}
              {(() => {
                const capY = margin.top + chartH - (55000 / maxBarValue) * chartH;
                return (
                  <g>
                    <line 
                      x1={margin.left} 
                      y1={capY} 
                      x2={svgWidth - margin.right} 
                      y2={capY} 
                      stroke="#cbd5e1" 
                      strokeWidth="1.5" 
                      strokeDasharray="4 4" 
                    />
                    <text 
                      x={svgWidth - margin.right} 
                      y={capY - 6} 
                      textAnchor="end" 
                      fontSize="9" 
                      fill="#64748b" 
                      fontWeight="600"
                    >
                      Monthly Cap: ₹55k
                    </text>
                  </g>
                );
              })()}

              {/* Baseline Axis */}
              <line 
                x1={margin.left} 
                y1={margin.top + chartH} 
                x2={svgWidth - margin.right} 
                y2={margin.top + chartH} 
                stroke="#cbd5e1" 
                strokeWidth="1.5" 
              />

              {/* Month Bars */}
              {monthlyTrends.map((m, idx) => {
                const x = margin.left + idx * stepW + (stepW - barWidth) / 2;
                const barH = (m.amount / maxBarValue) * chartH;
                const y = margin.top + chartH - barH;
                const isSelected = selectedMonth === m.month;
                const isHovered = hoveredBar?.month === m.month;

                return (
                  <g 
                    key={m.month}
                    className={`month-bar-group ${isSelected ? 'selected' : ''}`}
                    onMouseEnter={() => setHoveredBar(m)}
                    onMouseLeave={() => setHoveredBar(null)}
                    onClick={() => setSelectedMonth(isSelected ? 'All' : m.month)}
                  >
                    {/* Background hover pillar */}
                    <rect 
                      x={x - 4} 
                      y={margin.top} 
                      width={barWidth + 8} 
                      height={chartH} 
                      fill={isSelected ? '#eff6ff' : isHovered ? '#f8fafc' : 'transparent'} 
                      rx="6"
                    />

                    {/* Value label above bar */}
                    {m.amount > 0 && (
                      <text 
                        x={x + barWidth / 2} 
                        y={y - 6} 
                        textAnchor="middle" 
                        fontSize="9.5" 
                        fontWeight="700"
                        fill={isSelected ? '#0284c7' : '#334155'}
                      >
                        ₹{(m.amount / 1000).toFixed(1)}k
                      </text>
                    )}

                    {/* Main Bar */}
                    <rect 
                      className="main-bar"
                      x={x} 
                      y={m.amount > 0 ? y : margin.top + chartH - 2} 
                      width={barWidth} 
                      height={m.amount > 0 ? barH : 2} 
                      fill={isHovered ? 'url(#hoverBarGradient)' : isSelected ? 'url(#selectedBarGradient)' : 'url(#monthBarGradient)'} 
                      rx="4" 
                      ry="4"
                    />

                    {/* X-Axis Month Label */}
                    <text 
                      x={x + barWidth / 2} 
                      y={margin.top + chartH + 18} 
                      textAnchor="middle" 
                      fontSize="11" 
                      fontWeight={isSelected ? '700' : '500'} 
                      fill={isSelected ? '#0284c7' : '#475569'}
                    >
                      {m.month}
                    </text>
                  </g>
                );
              })}
            </svg>

            {/* Hover Tooltip Overlay */}
            {hoveredBar && (
              <div 
                style={{
                  position: 'absolute',
                  top: '10px',
                  right: '20px',
                  backgroundColor: '#ffffff',
                  border: '1px solid #cbd5e1',
                  borderRadius: '8px',
                  padding: '8px 14px',
                  boxShadow: '0 4px 12px rgba(0,0,0,0.08)',
                  fontSize: '0.82rem',
                  pointerEvents: 'none',
                  zIndex: 10
                }}
              >
                <div style={{ fontWeight: 700, color: '#0f172a', marginBottom: '2px' }}>
                  {hoveredBar.monthFullName}
                </div>
                <div style={{ color: '#0284c7', fontWeight: 600 }}>
                  Utilized: ₹{hoveredBar.amount.toLocaleString('en-IN')}
                </div>
                <div style={{ color: '#64748b', fontSize: '0.75rem' }}>
                  {hoveredBar.claimsCount} claims &bull; {hoveredBar.distinctEmployees} active employee(s)
                </div>
              </div>
            )}
          </div>
        </div>

        {/* GRAPH COMPONENT 2: PLAN-WISE BENEFIT DISTRIBUTION (DONUT CHART) */}
        <div className="chart-card">
          <div className="chart-card-header">
            <div>
              <h2 className="chart-card-title">
                <PieChartIcon size={18} color="#8b5cf6" />
                Benefit Distribution by Plan
              </h2>
              <div className="chart-card-subtitle">
                Share of claims across active company plans
              </div>
            </div>
          </div>

          <div className="donut-wrapper">
            <div className="donut-svg-container">
              <svg viewBox="0 0 160 160" width="160" height="160">
                {planDistribution.map((plan) => {
                  const strokeLength = (plan.sharePercentage / 100) * donutCircumference;
                  const strokeOffset = -((accumulatedPercent / 100) * donutCircumference);
                  accumulatedPercent += plan.sharePercentage;
                  const isHovered = hoveredDonutSlice?.name === plan.name;

                  return (
                    <circle
                      key={plan.name}
                      cx="80"
                      cy="80"
                      r={donutRadius}
                      fill="transparent"
                      stroke={plan.color}
                      strokeWidth={isHovered ? "22" : "18"}
                      strokeDasharray={`${strokeLength} ${donutCircumference}`}
                      strokeDashoffset={strokeOffset}
                      style={{ 
                        transition: 'stroke-width 0.2s ease, filter 0.2s ease', 
                        cursor: 'pointer',
                        transform: 'rotate(-90deg)',
                        transformOrigin: '50% 50%'
                      }}
                      onMouseEnter={() => setHoveredDonutSlice(plan)}
                      onMouseLeave={() => setHoveredDonutSlice(null)}
                    />
                  );
                })}
              </svg>

              <div className="donut-center-text">
                <div className="donut-center-label">
                  {hoveredDonutSlice ? hoveredDonutSlice.planCode : 'Total Spend'}
                </div>
                <div className="donut-center-amount">
                  ₹{hoveredDonutSlice ? (hoveredDonutSlice.totalUtilized / 1000).toFixed(0) + 'k' : (kpis.totalUtilized / 1000).toFixed(0) + 'k'}
                </div>
              </div>
            </div>

            <div className="donut-legend">
              {planDistribution.map(plan => (
                <div 
                  key={plan.name} 
                  className="donut-legend-item"
                  onMouseEnter={() => setHoveredDonutSlice(plan)}
                  onMouseLeave={() => setHoveredDonutSlice(null)}
                  onClick={() => setSelectedPlanCode(selectedPlanCode === plan.planCode ? 'All' : plan.planCode)}
                  style={{
                    backgroundColor: selectedPlanCode === plan.planCode ? '#eff6ff' : 'transparent',
                    cursor: 'pointer'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <div className="donut-legend-color" style={{ backgroundColor: plan.color }}></div>
                    <span style={{ fontWeight: 500, color: '#1e293b' }}>{plan.name}</span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ fontWeight: 700, color: '#0f172a' }}>{plan.sharePercentage}%</span>
                    <span style={{ color: '#64748b', fontSize: '0.78rem' }}>₹{(plan.totalUtilized / 1000).toFixed(0)}k</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

      </div>

      {/* ─── GRAPH COMPONENT 3: EMPLOYEE MONTHWISE PROGRESSION & MINI-STRIP ─ */}
      <div className="employee-progression-card">
        <div className="chart-card-header">
          <div>
            <h2 className="chart-card-title">
              <Users size={18} color="#10b981" />
              Employee-Wise Benefit Utilization & Monthwise Progression
            </h2>
            <div className="chart-card-subtitle">
              Individual allowances claimed, tracking active Employee IDs, and month-by-month activity sparklines.
            </div>
          </div>
          <div style={{ fontSize: '0.8rem', color: '#64748b' }}>
            Sorted by Total Consumed
          </div>
        </div>

        <div className="employee-row-grid">
          {employeeUtilization.map(emp => {
            const isSelected = selectedEmployeeId === emp.employeeId;
            const initials = emp.name.split(' ').map(n => n[0]).join('').substring(0, 2);

            return (
              <div 
                key={emp.employeeId} 
                className={`employee-utilization-row ${isSelected ? 'selected' : ''}`}
                onClick={() => setSelectedEmployeeId(isSelected ? 'All' : emp.employeeId)}
                style={{ cursor: 'pointer', borderColor: isSelected ? 'var(--brand-primary)' : '#f1f5f9' }}
              >
                {/* Employee Badge & Details */}
                <div className="employee-info-cell">
                  <div className="employee-avatar-badge">{initials}</div>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <strong style={{ fontSize: '0.9rem', color: '#0f172a' }}>{emp.name}</strong>
                      <span style={{ fontFamily: 'monospace', fontWeight: 700, fontSize: '0.72rem', backgroundColor: '#e2e8f0', color: '#1e293b', padding: '1px 6px', borderRadius: '4px' }}>
                        {emp.employeeId}
                      </span>
                    </div>
                    <span style={{ fontSize: '0.78rem', color: '#64748b' }}>{emp.role} &bull; {emp.claimsCount} claims</span>
                  </div>
                </div>

                {/* 12-Month Mini Sparkline Strip */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.7rem', color: '#94a3b8' }}>
                    <span>Jan</span>
                    <span>2026 Activity Progression</span>
                    <span>Dec</span>
                  </div>
                  <div className="mini-month-strip">
                    {monthlyTrends.map(m => {
                      const spendInMonth = emp.monthlyBreakdown[m.month] || 0;
                      const heightPercent = spendInMonth > 0 ? Math.max(20, Math.min(100, (spendInMonth / 25000) * 100)) : 10;
                      return (
                        <div 
                          key={m.month}
                          className={`mini-month-bar ${spendInMonth > 0 ? 'active' : ''}`}
                          style={{ 
                            height: `${heightPercent}%`, 
                            backgroundColor: spendInMonth > 0 ? '#0284c7' : '#e2e8f0' 
                          }}
                          title={`${m.month}: ₹${spendInMonth.toLocaleString('en-IN')}`}
                        />
                      );
                    })}
                  </div>
                </div>

                {/* Amount Utilized & Cap */}
                <div>
                  <div style={{ fontSize: '0.95rem', fontWeight: 700, color: '#0f172a' }}>
                    ₹{emp.totalUtilized.toLocaleString('en-IN')}
                  </div>
                  <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                    Cap: ₹{emp.annualBenefitCap.toLocaleString('en-IN')}/yr
                  </div>
                </div>

                {/* Percentage Progress Bar */}
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', fontWeight: 600, color: emp.utilizationRate > 80 ? '#b91c1c' : '#0369a1', marginBottom: '4px' }}>
                    <span>{emp.utilizationRate}%</span>
                    <span style={{ fontSize: '0.7rem', color: '#64748b' }}>used</span>
                  </div>
                  <div style={{ width: '100%', height: '6px', backgroundColor: '#e2e8f0', borderRadius: '3px', overflow: 'hidden' }}>
                    <div 
                      style={{ 
                        height: '100%', 
                        width: `${emp.utilizationRate}%`, 
                        background: emp.utilizationRate > 80 
                          ? 'linear-gradient(90deg, #f59e0b 0%, #ef4444 100%)' 
                          : 'linear-gradient(90deg, #0284c7 0%, #10b981 100%)',
                        borderRadius: '3px'
                      }} 
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ─── DETAILED FILTER & TRANSACTIONS BREAKDOWN ─────────────────────── */}
      <div className="chart-card">
        <div className="chart-card-header">
          <div>
            <h2 className="chart-card-title">
              <Layers size={18} color="#0284c7" />
              Itemized Claims Ledger & Employee Tracking
            </h2>
            <div className="chart-card-subtitle">
              Verified claims under active company benefits plans with exact date, employee ID, and approval status.
            </div>
          </div>

          <div style={{ fontSize: '0.82rem', color: '#64748b' }}>
            Showing <strong>{filteredClaims.length}</strong> of <strong>{claims.length}</strong> recorded claims
          </div>
        </div>

        {/* Interactive Filter Bar */}
        <div className="benefits-filter-bar">
          {/* Search Box */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flex: 1, minWidth: '240px', backgroundColor: '#f8fafc', padding: '0.45rem 0.75rem', borderRadius: '6px', border: '1px solid #cbd5e1' }}>
            <Search size={16} color="#64748b" />
            <input 
              id="benefits-claim-search"
              type="text"
              placeholder="Search by Employee ID, Name, or Benefit Plan..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={{ border: 'none', outline: 'none', backgroundColor: 'transparent', width: '100%', fontSize: '0.85rem' }}
            />
            {searchTerm && (
              <button 
                onClick={() => setSearchTerm('')} 
                style={{ border: 'none', background: 'none', cursor: 'pointer', color: '#94a3b8', fontSize: '0.85rem' }}
              >
                ✕
              </button>
            )}
          </div>

          {/* Month Selector */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <label htmlFor="filter-month-select" style={{ fontSize: '0.8rem', fontWeight: 600, color: '#475569' }}>
              Month:
            </label>
            <select 
              id="filter-month-select"
              className="filter-select"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
            >
              <option value="All">All Months (Jan-Dec)</option>
              {monthlyTrends.map(m => (
                <option key={m.month} value={m.month}>{m.month} (₹{(m.amount/1000).toFixed(0)}k)</option>
              ))}
            </select>
          </div>

          {/* Plan Selector */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <label htmlFor="filter-plan-select" style={{ fontSize: '0.8rem', fontWeight: 600, color: '#475569' }}>
              Plan:
            </label>
            <select 
              id="filter-plan-select"
              className="filter-select"
              value={selectedPlanCode}
              onChange={(e) => setSelectedPlanCode(e.target.value)}
            >
              <option value="All">All Benefit Plans</option>
              {planDistribution.map(p => (
                <option key={p.planCode} value={p.planCode}>{p.planCode} - {p.name}</option>
              ))}
            </select>
          </div>

          {/* Employee ID Selector */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <label htmlFor="filter-employee-select" style={{ fontSize: '0.8rem', fontWeight: 600, color: '#475569' }}>
              Employee:
            </label>
            <select 
              id="filter-employee-select"
              className="filter-select"
              value={selectedEmployeeId}
              onChange={(e) => setSelectedEmployeeId(e.target.value)}
            >
              <option value="All">All Employees</option>
              {employeeUtilization.map(u => (
                <option key={u.employeeId} value={u.employeeId}>{u.employeeId} &bull; {u.name}</option>
              ))}
            </select>
          </div>

          {/* Reset Filters button */}
          {(selectedMonth !== 'All' || selectedPlanCode !== 'All' || selectedEmployeeId !== 'All' || searchTerm) && (
            <button 
              id="reset-benefits-filters"
              onClick={() => {
                setSelectedMonth('All');
                setSelectedPlanCode('All');
                setSelectedEmployeeId('All');
                setSearchTerm('');
              }}
              style={{
                border: 'none',
                background: 'none',
                color: '#0284c7',
                fontSize: '0.8rem',
                fontWeight: 600,
                cursor: 'pointer',
                textDecoration: 'underline'
              }}
            >
              Reset Filters
            </button>
          )}
        </div>

        {/* Claims Table */}
        {filteredClaims.length === 0 ? (
          <EmptyState 
            icon={HeartHandshake}
            title="No Claims Found"
            description="No employee benefit claims match the selected month, plan, or employee filter."
          />
        ) : (
          <div style={{ marginTop: '1rem' }}>
            <Table columns={tableColumns} data={filteredClaims} />
          </div>
        )}
      </div>

      {/* ─── MODAL: SUBMIT EMPLOYEE BENEFIT CLAIM ─────────────────────────── */}
      <Modal
        isOpen={isClaimModalOpen}
        onClose={() => setIsClaimModalOpen(false)}
        title="Submit Employee Benefit Claim"
        maxWidth="620px"
      >
        {(() => {
          const currentBenefitPlans = allBenefitsPlans.length > 0 ? allBenefitsPlans : (planDistribution || []);
          const selectedPlanDetails = currentBenefitPlans.find(p => p.name === claimForm.planName) || currentBenefitPlans[0];
          const selectedPlanAllowance = selectedPlanDetails?.benefitDetails?.allowance || selectedPlanDetails?.allowance || 25000;
          const claimAmountNum = parseFloat(claimForm.amount) || 0;
          const isWithinAllowance = claimAmountNum > 0 && claimAmountNum <= selectedPlanAllowance;
          const isExceedingAllowance = claimAmountNum > selectedPlanAllowance;

          return (
            <form onSubmit={handleSubmitBenefitClaim} className="benefit-claim-form">
              
              {/* Employee ID input & quick selection */}
              <div className="benefit-form-group">
                <label>
                  <span>Employee ID <strong style={{ color: '#ef4444' }}>*</strong></span>
                  <span style={{ fontSize: '0.75rem', color: '#64748b' }}>Select below or enter custom ID</span>
                </label>
                <input
                  id="benefit-employee-id-input"
                  type="text"
                  required
                  className="benefit-form-input"
                  placeholder="e.g. EMP-1042"
                  value={claimForm.employeeId}
                  onChange={e => {
                    const val = e.target.value;
                    const match = employeeUtilization.find(u => u.employeeId?.toLowerCase() === val.trim().toLowerCase());
                    setClaimForm({ ...claimForm, employeeId: val, employeeName: match?.name || claimForm.employeeName });
                  }}
                />
                {/* Quick-pick Employee ID chips */}
                <div className="emp-chips-container">
                  {employeeUtilization.slice(0, 6).map(emp => (
                    <button
                      type="button"
                      key={emp.employeeId}
                      className={`emp-chip ${claimForm.employeeId === emp.employeeId ? 'selected' : ''}`}
                      onClick={() => setClaimForm({ ...claimForm, employeeId: emp.employeeId, employeeName: emp.name })}
                    >
                      {emp.employeeId} ({emp.name.split(' ')[0]})
                    </button>
                  ))}
                </div>
              </div>

              {/* Benefit Plan / Category */}
              <div className="benefit-form-group">
                <label>
                  <span>Benefit Plan / Policy Category <strong style={{ color: '#ef4444' }}>*</strong></span>
                  <span style={{ fontSize: '0.75rem', color: '#0284c7', fontWeight: 600 }}>
                    Cap: ₹{selectedPlanAllowance.toLocaleString('en-IN')}
                  </span>
                </label>
                <select
                  id="benefit-plan-select"
                  required
                  className="benefit-form-select"
                  value={claimForm.planName}
                  onChange={e => setClaimForm({ ...claimForm, planName: e.target.value })}
                >
                  {currentBenefitPlans.map(plan => (
                    <option key={plan.id || plan._id || plan.name} value={plan.name}>
                      {plan.name} (Allowance: ₹{(plan.benefitDetails?.allowance || plan.allowance || 25000).toLocaleString('en-IN')})
                    </option>
                  ))}
                </select>
              </div>

              {/* Amount input with live compliance feedback */}
              <div className="benefit-form-group">
                <label>
                  <span>Claim Amount (₹) <strong style={{ color: '#ef4444' }}>*</strong></span>
                  <span style={{ fontSize: '0.75rem', color: '#64748b' }}>Payment total from receipt</span>
                </label>
                <input
                  id="benefit-amount-input"
                  type="number"
                  step="0.01"
                  required
                  min="1"
                  className="benefit-form-input"
                  placeholder={`e.g. ${Math.round(selectedPlanAllowance * 0.5)}`}
                  value={claimForm.amount}
                  onChange={e => setClaimForm({ ...claimForm, amount: e.target.value })}
                />
                {/* Live rule verification badge */}
                {isWithinAllowance && (
                  <div className="compliance-badge success">
                    <CheckCircle2 size={16} />
                    <span>✓ Amount ₹{claimAmountNum.toLocaleString('en-IN')} is within policy allowance cap (₹{selectedPlanAllowance.toLocaleString('en-IN')}). Will be automatically approved.</span>
                  </div>
                )}
                {isExceedingAllowance && (
                  <div className="compliance-badge warning">
                    <AlertTriangle size={16} />
                    <span>⚠️ Amount ₹{claimAmountNum.toLocaleString('en-IN')} exceeds policy allowance cap (₹{selectedPlanAllowance.toLocaleString('en-IN')}). Will require manager review.</span>
                  </div>
                )}
              </div>

              {/* Date & Description */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '1rem' }}>
                <div className="benefit-form-group">
                  <label>Claim Date <strong style={{ color: '#ef4444' }}>*</strong></label>
                  <input
                    id="benefit-date-input"
                    type="date"
                    required
                    className="benefit-form-input"
                    value={claimForm.date}
                    onChange={e => setClaimForm({ ...claimForm, date: e.target.value })}
                  />
                </div>
                <div className="benefit-form-group">
                  <label>Description / Item Purpose</label>
                  <input
                    id="benefit-description-input"
                    type="text"
                    className="benefit-form-input"
                    placeholder="e.g. Certification exam registration fee"
                    value={claimForm.description}
                    onChange={e => setClaimForm({ ...claimForm, description: e.target.value })}
                  />
                </div>
              </div>

              {/* Invoice or Payment Receipt File Upload (REQUIRED) */}
              <div className="benefit-form-group">
                <label>
                  <span>Invoice or Payment Receipt <strong style={{ color: '#ef4444' }}>*</strong></span>
                  <span style={{ fontSize: '0.75rem', color: '#64748b' }}>PDF, JPG, PNG, WEBP</span>
                </label>

                <input
                  type="file"
                  id="benefit-receipt-file-input"
                  accept=".pdf,image/png,image/jpeg,image/jpg,image/webp"
                  style={{ display: 'none' }}
                  onChange={e => {
                    if (e.target.files && e.target.files[0]) {
                      setClaimReceiptFile(e.target.files[0]);
                      setClaimReceiptName(e.target.files[0].name);
                    }
                  }}
                />

                {!claimReceiptFile ? (
                  <div
                    id="receipt-dropzone-click"
                    className="receipt-dropzone"
                    onClick={() => document.getElementById('benefit-receipt-file-input').click()}
                  >
                    <Upload size={24} color="#0284c7" />
                    <div style={{ fontSize: '0.875rem', fontWeight: 600, color: '#0f172a' }}>
                      Click to Upload Invoice or Payment Receipt
                    </div>
                    <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                      Official receipt, bill, or UPI payment screenshot required for automated AI policy verification.
                    </div>
                  </div>
                ) : (
                  <div className="receipt-file-badge">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', overflow: 'hidden' }}>
                      <FileText size={18} color="#0284c7" />
                      <span style={{ textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>
                        {claimReceiptName} ({Math.round(claimReceiptFile.size / 1024)} KB)
                      </span>
                      <span style={{ fontSize: '0.7rem', backgroundColor: '#dcfce7', color: '#15803d', padding: '1px 6px', borderRadius: '4px', fontWeight: 600 }}>
                        Attached ✓
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => { setClaimReceiptFile(null); setClaimReceiptName(''); }}
                      style={{ border: 'none', background: 'transparent', color: '#0369a1', cursor: 'pointer', padding: '2px 6px', fontWeight: 'bold' }}
                      title="Remove file"
                    >
                      ✕
                    </button>
                  </div>
                )}
              </div>

              {/* Form Actions */}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.5rem', paddingTop: '0.75rem', borderTop: '1px solid #e2e8f0' }}>
                <Button variant="secondary" type="button" onClick={() => setIsClaimModalOpen(false)} disabled={isSubmittingClaim}>
                  Cancel
                </Button>
                <Button id="submit-benefit-form-btn" variant="primary" type="submit" disabled={isSubmittingClaim}>
                  {isSubmittingClaim ? 'AI Verifying & Approving...' : 'Verify & Approve Benefit Claim'}
                </Button>
              </div>
            </form>
          );
        })()}
      </Modal>

    </div>
  );
};
