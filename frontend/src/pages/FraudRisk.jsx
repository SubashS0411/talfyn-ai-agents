import React, { useState, useEffect } from 'react';
import { AlertTriangle, ShieldCheck, Shield } from 'lucide-react';
import { EmptyState } from '../components/EmptyState/EmptyState';

export const FraudRisk = () => {
  const [alerts, setAlerts] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchAlerts = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const token = localStorage.getItem('token');
      const res = await fetch('http://localhost:8000/api/fraud-risk', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) {
        if (res.status === 404) {
          setAlerts([]);
          return;
        }
        throw new Error('Failed to fetch risk alerts');
      }
      const data = await res.json();
      setAlerts(data);
    } catch (err) {
      console.error(err);
      setError('Could not load fraud alerts. Backend service might be unavailable.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchAlerts();
  }, []);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <header>
        <h1 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: '0.25rem' }}>Fraud & Risk Control</h1>
        <p style={{ color: 'var(--text-secondary)' }}>AI-powered risk analysis and flagged transactions</p>
      </header>
      
      {isLoading ? (
        <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>Analyzing risk factors...</div>
      ) : error ? (
        <div style={{ padding: '1rem', backgroundColor: '#fee2e2', color: '#991b1b', borderRadius: 'var(--radius-md)' }}>
          {error}
        </div>
      ) : alerts.length === 0 ? (
        <EmptyState 
          icon={Shield}
          title="No Active Threats"
          description="Your financial operations look secure. AI Agents have not flagged any anomalous transactions or policy violations."
        />
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(350px, 1fr))', gap: '1.5rem' }}>
          {alerts.map((alert, idx) => (
            <div key={idx} style={{ backgroundColor: 'var(--bg-surface)', padding: '1.5rem', borderRadius: 'var(--radius-lg)', border: '1px solid var(--border-color)', borderLeft: '4px solid #ef4444' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1rem' }}>
                <AlertTriangle color="#ef4444" />
                <h3 style={{ fontWeight: 600 }}>{alert.title}</h3>
              </div>
              <p style={{ color: 'var(--text-secondary)', lineHeight: 1.5 }}>{alert.description}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
