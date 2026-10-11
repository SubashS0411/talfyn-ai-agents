import React, { useState, useEffect } from 'react';
import { Database, Plus, Trash2, FileText, CheckCircle2 } from 'lucide-react';
import { EmptyState } from '../components/EmptyState/EmptyState';
import { Button } from '../components/Button/Button';
import { Modal } from '../components/Modal/Modal';
import { Input } from '../components/Input/Input';
import { showToast } from '../components/Toast/Toast';

export const AdminKnowledge = () => {
  const [data, setData] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  
  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [topic, setTopic] = useState('');
  const [description, setDescription] = useState('');
  const [articles, setArticles] = useState(1);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchData = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const token = localStorage.getItem('token') || localStorage.getItem('talfyn_token');
      const res = await fetch('http://localhost:8000/api/admin/knowledge', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) {
        if (res.status === 404) {
          setData([]);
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

  const handleUploadRule = async (e) => {
    e.preventDefault();
    if (!topic.trim()) return;
    setIsSubmitting(true);
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('talfyn_token');
      const res = await fetch('http://localhost:8000/api/admin/knowledge', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ topic, description, articles })
      });
      if (!res.ok) throw new Error('Failed to upload rule');
      showToast('success', 'Policy Uploaded', 'Global rule registered across AI agent fleet.');
      setIsModalOpen(false);
      setTopic('');
      setDescription('');
      setArticles(1);
      fetchData();
    } catch (err) {
      showToast('error', 'Error', err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this global knowledge topic?')) return;
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('talfyn_token');
      const res = await fetch(`http://localhost:8000/api/admin/knowledge/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Failed to delete topic');
      showToast('success', 'Topic Deleted');
      fetchData();
    } catch (err) {
      showToast('error', 'Error', err.message);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: '0.25rem' }}>Global Knowledge Base</h1>
          <p style={{ color: 'var(--text-secondary)' }}>Platform-level compliance guidelines, tax rules, and AI detection baselines.</p>
        </div>
        <Button onClick={() => setIsModalOpen(true)}>
          <Plus size={18} style={{ marginRight: '0.5rem' }} />
          Upload Rule / Document
        </Button>
      </header>
      
      {isLoading ? (
        <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>Loading...</div>
      ) : error ? (
        <div style={{ padding: '1rem', backgroundColor: '#fee2e2', color: '#991b1b', borderRadius: 'var(--radius-md)' }}>
          {error}
        </div>
      ) : data.length === 0 ? (
        <EmptyState 
          icon={Database}
          title="No Knowledge Base Found"
          description="There is currently no global knowledge content."
        />
      ) : (
        <div className="card" style={{ overflowX: 'auto', backgroundColor: '#fff', borderRadius: '8px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }}>
          <table className="table" style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid #eee' }}>
                <th style={{ padding: '12px 16px' }}>Topic & Description</th>
                <th style={{ padding: '12px 16px' }}>Indexed Articles</th>
                <th style={{ padding: '12px 16px' }}>Last Updated</th>
                <th style={{ padding: '12px 16px', textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {data.map(topicItem => (
                <tr key={topicItem.id} style={{ borderBottom: '1px solid #f9f9f9' }}>
                  <td style={{ padding: '12px 16px', fontWeight: 500 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                      <div style={{ padding: '0.5rem', backgroundColor: 'var(--bg-secondary)', borderRadius: 'var(--radius-md)', color: 'var(--brand-primary)' }}>
                        <Database size={16} />
                      </div>
                      <div>
                        <div>{topicItem.topic}</div>
                        <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', fontWeight: 400 }}>{topicItem.description}</div>
                      </div>
                    </div>
                  </td>
                  <td style={{ padding: '12px 16px' }}>{topicItem.articles}</td>
                  <td style={{ padding: '12px 16px', color: 'var(--text-secondary)' }}>
                    {new Date(topicItem.lastUpdated).toLocaleDateString()}
                  </td>
                  <td style={{ padding: '12px 16px', textAlign: 'right' }}>
                    <button 
                      onClick={() => handleDelete(topicItem.id)}
                      style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', padding: '0.25rem' }}
                      title="Delete Rule"
                    >
                      <Trash2 size={16} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Upload Global Rule Modal */}
      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="Upload Global Policy / Rule">
        <form onSubmit={handleUploadRule} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <Input 
            label="Rule / Policy Topic" 
            required 
            value={topic} 
            onChange={e => setTopic(e.target.value)} 
            placeholder="e.g. Cross-Border VAT Rules 2026" 
          />
          <div>
            <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 500, marginBottom: '0.35rem' }}>Description & Scope</label>
            <textarea 
              value={description}
              onChange={e => setDescription(e.target.value)}
              placeholder="Outline the operational rules AI agents must enforce..."
              rows={3}
              style={{ width: '100%', padding: '0.625rem', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)', fontFamily: 'inherit' }}
            />
          </div>
          <Input 
            label="Indexed Articles / Clauses Count" 
            type="number"
            value={articles} 
            onChange={e => setArticles(e.target.value)} 
            min={1}
          />
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1rem' }}>
            <Button variant="secondary" type="button" onClick={() => setIsModalOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Uploading...' : 'Publish to AI Agents'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
