import React, { useState, useEffect } from 'react';
import { PieChart, TrendingDown, IndianRupee, Download } from 'lucide-react';
import { EmptyState } from '../components/EmptyState/EmptyState';
import { Button } from '../components/Button/Button';

export const Reports = () => {
  const [data, setData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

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
    
    // Create CSV content
    let csvContent = "Report Type,Value\n";
    csvContent += `Total AP (Invoices),${data.totalInvoices}\n`;
    csvContent += `Total Expenses,${data.totalExpenses}\n\n`;
    
    csvContent += "Expense Category,Amount\n";
    if (data.expenseCategories && data.expenseCategories.length > 0) {
      data.expenseCategories.forEach(cat => {
        csvContent += `${cat.category},${cat.amount}\n`;
      });
    }

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `financial_report_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 700, margin: 0 }}>Financial Reports</h1>
          <p style={{ color: 'var(--text-secondary)' }}>Generate and review real-time AI-powered financial analytics.</p>
        </div>
        {data && (
          <Button onClick={exportToCSV}>
            <Download size={16} style={{ marginRight: '0.4rem' }} /> Export CSV
          </Button>
        )}
      </header>
      
      {isLoading ? (
        <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>Loading financial data...</div>
      ) : error ? (
        <div style={{ padding: '1rem', backgroundColor: '#fee2e2', color: '#991b1b', borderRadius: 'var(--radius-md)' }}>
          {error}
        </div>
      ) : !data || (data.totalInvoices === 0 && data.totalExpenses === 0) ? (
        <EmptyState 
          icon={PieChart}
          title="No Data Found"
          description="There are no approved invoices or expenses to generate reports from yet."
        />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
          
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '1.5rem' }}>
            {/* Card 1 */}
            <div style={{ backgroundColor: 'var(--bg-surface)', padding: '1.5rem', borderRadius: 'var(--radius-lg)', border: '1px solid var(--border-color)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.5rem', color: 'var(--text-secondary)' }}>
                <IndianRupee size={20} />
                <span>Total AP (Invoices)</span>
              </div>
              <h2 style={{ fontSize: '2rem', fontWeight: 700 }}>₹{data.totalInvoices.toFixed(2)}</h2>
            </div>
            
            {/* Card 2 */}
            <div style={{ backgroundColor: 'var(--bg-surface)', padding: '1.5rem', borderRadius: 'var(--radius-lg)', border: '1px solid var(--border-color)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.5rem', color: 'var(--text-secondary)' }}>
                <TrendingDown size={20} color="#ef4444" />
                <span>Total Expenses</span>
              </div>
              <h2 style={{ fontSize: '2rem', fontWeight: 700 }}>₹{data.totalExpenses.toFixed(2)}</h2>
            </div>
          </div>

          <div style={{ backgroundColor: 'var(--bg-surface)', padding: '1.5rem', borderRadius: 'var(--radius-lg)', border: '1px solid var(--border-color)' }}>
            <h3 style={{ fontSize: '1.25rem', fontWeight: 600, marginBottom: '1.5rem' }}>Expenses by Category</h3>
            {data.expenseCategories.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                {data.expenseCategories.map(cat => (
                  <div key={cat.category} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border-color)', paddingBottom: '0.5rem' }}>
                    <span style={{ fontWeight: 500 }}>{cat.category}</span>
                    <span style={{ color: 'var(--text-secondary)' }}>₹{cat.amount.toFixed(2)}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p style={{ color: 'var(--text-secondary)' }}>No expense data available.</p>
            )}
          </div>

        </div>
      )}
    </div>
  );
};
