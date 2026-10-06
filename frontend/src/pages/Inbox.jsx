import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle, AlertCircle, Clock, Inbox as InboxIcon } from 'lucide-react';
import { Button } from '../components/Button/Button';
import { EmptyState } from '../components/EmptyState/EmptyState';
import './Inbox.css';

export const Inbox = () => {
  const navigate = useNavigate();
  const [tasks, setTasks] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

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

  return (
    <div className="inbox-page">
      <header className="page-header" style={{ marginBottom: '1.5rem' }}>
        <div>
          <h1 className="page-title" style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: '0.25rem' }}>Inbox & Tasks</h1>
          <p className="page-subtitle" style={{ color: 'var(--text-secondary)' }}>Tasks requiring your attention</p>
        </div>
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
          tasks.map(task => (
            <div key={task.taskId} className="task-card">
              <div className="task-info">
                <div className="task-icon">
                  {task.risk === 'high' || task.risk === 'critical' ? <AlertCircle color="#ef4444" size={24} /> : <Clock color="#3b82f6" size={24} />}
                </div>
                <div className="task-details">
                  <h3 className="task-title">{task.type}: {task.reference}</h3>
                  <p className="task-meta">Agent: {task.agent} • {new Date(task.date).toLocaleDateString()}</p>
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                <span style={{ fontSize: '0.875rem', color: 'var(--text-secondary)' }}>Status: {task.status}</span>
                <Button variant="secondary" size="sm" onClick={() => navigate(task.route)}>Review Task</Button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
