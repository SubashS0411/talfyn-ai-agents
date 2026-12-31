import React, { useState, useEffect } from 'react';
import { Settings } from 'lucide-react';
import { EmptyState } from '../components/EmptyState/EmptyState';
import { showToast } from '../components/Toast/Toast';

export const AdminSettings = () => {
  const [data, setData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isSaving, setIsSaving] = useState(false);

  const fetchData = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const token = localStorage.getItem('token') || localStorage.getItem('talfyn_token');
      const res = await fetch('http://localhost:8000/api/admin/settings', {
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
      setError('Could not load data. Backend service might be unavailable.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('talfyn_token');
      const res = await fetch('http://localhost:8000/api/admin/settings', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(data)
      });
      if (!res.ok) throw new Error('Failed to save settings');
      await res.json();
      showToast('success', 'Settings Saved', 'Platform settings successfully updated.');
    } catch (err) {
      showToast('error', 'Save Failed', err.message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleMaintenance = () => {
    setData(prev => ({ ...prev, maintenanceMode: !prev.maintenanceMode }));
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <header>
        <h1 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: '0.25rem' }}>Platform Settings</h1>
        <p style={{ color: 'var(--text-secondary)' }}>Configure core platform parameters.</p>
      </header>
      
      {isLoading ? (
        <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>Loading...</div>
      ) : error ? (
        <div style={{ padding: '1rem', backgroundColor: '#fee2e2', color: '#991b1b', borderRadius: 'var(--radius-md)' }}>
          {error}
        </div>
      ) : !data || Object.keys(data).length === 0 ? (
        <EmptyState 
          icon={Settings}
          title="No Settings Found"
          description="There are currently no settings configured."
        />
      ) : (
        <div className="card" style={{ padding: '2rem', display: 'flex', flexDirection: 'column', gap: '1.5rem', backgroundColor: '#fff', borderRadius: '8px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }}>
          <div>
            <h3 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '0.5rem' }}>Maintenance Mode</h3>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
              <span className={`badge ${data.maintenanceMode ? 'badge-danger' : 'badge-success'}`}>
                {data.maintenanceMode ? 'Enabled' : 'Disabled'}
              </span>
              <button className="btn btn-ghost btn-sm" onClick={handleToggleMaintenance}>Toggle</button>
            </div>
          </div>
          <hr style={{ border: 'none', borderTop: '1px solid #eee' }} />
          <div>
            <h3 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '0.5rem' }}>Global Alert Message</h3>
            <input 
              type="text" 
              className="input" 
              value={data.globalAlert || ''} 
              onChange={(e) => setData(prev => ({ ...prev, globalAlert: e.target.value }))}
              placeholder="e.g. Scheduled maintenance at 2 AM" 
              style={{ width: '100%', maxWidth: '400px', padding: '0.75rem', border: '1px solid #ddd', borderRadius: '4px' }} 
            />
          </div>
          <hr style={{ border: 'none', borderTop: '1px solid #eee' }} />
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1.5rem' }}>
            <div>
              <h3 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '0.5rem' }}>Max Upload Size (MB)</h3>
              <input 
                type="number" 
                className="input" 
                value={data.maxUploadSizeMB} 
                onChange={(e) => setData(prev => ({ ...prev, maxUploadSizeMB: parseInt(e.target.value) || 0 }))}
                style={{ width: '100%', padding: '0.75rem', border: '1px solid #ddd', borderRadius: '4px' }} 
              />
            </div>
            <div>
              <h3 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '0.5rem' }}>AI Confidence Threshold</h3>
              <input 
                type="number" 
                className="input" 
                step="0.01" 
                value={data.aiConfidenceThreshold} 
                onChange={(e) => setData(prev => ({ ...prev, aiConfidenceThreshold: parseFloat(e.target.value) || 0 }))}
                style={{ width: '100%', padding: '0.75rem', border: '1px solid #ddd', borderRadius: '4px' }} 
              />
            </div>
          </div>
          <div style={{ marginTop: '1rem' }}>
            <button className="btn btn-primary" onClick={handleSave} disabled={isSaving}>
              {isSaving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
