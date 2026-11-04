import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle, AlertCircle, Clock, Inbox as InboxIcon, RefreshCw, Mail } from 'lucide-react';
import { Button } from '../components/Button/Button';
import { EmptyState } from '../components/EmptyState/EmptyState';
import { Pagination } from '../components/Pagination/Pagination';
import { showToast } from '../components/Toast/Toast';
import './Inbox.css';

export const Inbox = () => {
  const navigate = useNavigate();
  const [tasks, setTasks] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isSyncingEmail, setIsSyncingEmail] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;

  const fetchTasks = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const token = localStorage.getItem('token');
      const res = await fetch('http://localhost:8000/api/inbox/tasks', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) {
        if (res.status === 404) {
          setTasks([]);
          return;
        }
        throw new Error('Failed to fetch tasks');
      }
      const data = await res.json();
      setTasks(data);
    } catch (err) {
      console.error(err);
      setError('Could not load inbox tasks. Backend service might be unavailable.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchTasks();
  }, []);

  const handleSyncEmail = async () => {
    setIsSyncingEmail(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('http://localhost:8000/api/inbox/sync-email', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.count > 0) {
        showToast('success', 'Inbound Emails Ingested', `${data.count} new invoice(s) synced from email intake.`);
      } else {
        showToast('info', 'Email Intake Checked', 'Checked Mailpit inbound feed. No new attachments.');
      }
      await fetchTasks();
    } catch (err) {
      showToast('error', 'Sync Failed', err.message);
    } finally {
      setIsSyncingEmail(false);
    }
  };

  return (
    <div className="inbox-page">
      <header className="page-header" style={{ marginBottom: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h1 className="page-title" style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: '0.25rem' }}>Inbox & Tasks</h1>
          <p className="page-subtitle" style={{ color: 'var(--text-secondary)' }}>Tasks requiring your attention</p>
        </div>
        <Button variant="secondary" onClick={handleSyncEmail} disabled={isSyncingEmail}>
          <RefreshCw size={16} style={{ marginRight: '0.4rem', animation: isSyncingEmail ? 'spin 1s linear infinite' : 'none' }} />
          {isSyncingEmail ? 'Checking...' : 'Sync Inbound Email'}
        </Button>
      </header>
      
      <div className="task-list">
        {isLoading ? (
          <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>Loading tasks...</div>
        ) : error ? (
          <div style={{ padding: '1rem', backgroundColor: '#fee2e2', color: '#991b1b', borderRadius: 'var(--radius-md)' }}>
            {error}
          </div>
        ) : tasks.length === 0 ? (
          <EmptyState 
            icon={InboxIcon}
            title="Inbox Zero"
            description="You don't have any pending tasks right now. Check back later when AI agents need your review."
          />
        ) : (
          <>
          {tasks.slice((currentPage - 1) * pageSize, currentPage * pageSize).map(task => (
            <div key={task.taskId} className="task-card">
              <div className="task-info">
                <div className="task-icon">
                  {task.risk === 'high' || task.risk === 'critical' ? (
                    <AlertCircle color="#ef4444" size={24} />
                  ) : task.source === 'email' ? (
                    <Mail color="#2563eb" size={24} />
                  ) : (
                    <Clock color="#3b82f6" size={24} />
                  )}
                </div>
                <div className="task-details">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <h3 className="task-title" style={{ margin: 0 }}>{task.type}: {task.reference}</h3>
                    {task.source === 'email' && (
                      <span style={{ fontSize: '0.7rem', backgroundColor: '#eff6ff', color: '#2563eb', padding: '1px 6px', borderRadius: '4px', border: '1px solid #bfdbfe', fontWeight: 600 }}>
                        Emailed
                      </span>
                    )}
                  </div>
                  <p className="task-meta" style={{ marginTop: '4px' }}>
                    Agent: <strong>{task.agent}</strong> {task.senderEmail && `• From: ${task.senderEmail}`} • {new Date(task.date).toLocaleDateString()}
                  </p>
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                <span style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>Status: {task.status}</span>
                <Button variant="secondary" size="sm" onClick={() => navigate(task.route)}>Review Task</Button>
              </div>
            </div>
          ))}
          <Pagination 
            currentPage={currentPage} 
            totalItems={tasks.length} 
            pageSize={pageSize} 
            onPageChange={setCurrentPage} 
            itemLabel="tasks" 
            className="standalone" 
          />
        </>
        )}
      </div>
    </div>
  );
};
