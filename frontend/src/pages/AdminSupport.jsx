import React, { useState, useEffect } from 'react';
import { LifeBuoy, Plus, MessageSquare, CheckCircle, Clock } from 'lucide-react';
import { EmptyState } from '../components/EmptyState/EmptyState';
import { Button } from '../components/Button/Button';
import { Modal } from '../components/Modal/Modal';
import { Input } from '../components/Input/Input';
import { Badge } from '../components/Badge/Badge';
import { showToast } from '../components/Toast/Toast';

export const AdminSupport = () => {
  const [data, setData] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  // View / Edit Modal State
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [statusVal, setStatusVal] = useState('Open');
  const [priorityVal, setPriorityVal] = useState('Medium');
  const [resolutionNote, setResolutionNote] = useState('');
  const [isUpdating, setIsUpdating] = useState(false);

  // Create Ticket Modal State
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [createForm, setCreateForm] = useState({
    company: '',
    subject: '',
    description: '',
    priority: 'Medium'
  });
  const [isCreating, setIsCreating] = useState(false);

  const fetchData = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const token = localStorage.getItem('token') || localStorage.getItem('talfyn_token');
      const res = await fetch('http://localhost:8000/api/admin/support', {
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

  const handleViewTicket = (ticket) => {
    setSelectedTicket(ticket);
    setStatusVal(ticket.status || 'Open');
    setPriorityVal(ticket.priority || 'Medium');
    setResolutionNote('');
    setIsDetailModalOpen(true);
  };

  const handleUpdateTicket = async (e) => {
    e.preventDefault();
    if (!selectedTicket) return;

    setIsUpdating(true);
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('talfyn_token');
      const res = await fetch(`http://localhost:8000/api/admin/support/${selectedTicket.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          status: statusVal,
          priority: priorityVal,
          resolutionNote: resolutionNote.trim() || undefined
        })
      });

      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.error || 'Failed to update ticket');
      }

      showToast('success', 'Ticket Updated', `Ticket ${selectedTicket.id} updated to ${statusVal}.`);
      setIsDetailModalOpen(false);
      fetchData();
    } catch (err) {
      showToast('error', 'Update Failed', err.message);
    } finally {
      setIsUpdating(false);
    }
  };

  const handleCreateTicket = async (e) => {
    e.preventDefault();
    if (!createForm.company || !createForm.subject) {
      showToast('error', 'Validation Error', 'Company name and subject are required.');
      return;
    }

    setIsCreating(true);
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('talfyn_token');
      const res = await fetch('http://localhost:8000/api/admin/support', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(createForm)
      });

      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.error || 'Failed to create ticket');
      }

      showToast('success', 'Ticket Logged', 'Support incident recorded successfully.');
      setIsCreateModalOpen(false);
      setCreateForm({ company: '', subject: '', description: '', priority: 'Medium' });
      fetchData();
    } catch (err) {
      showToast('error', 'Creation Failed', err.message);
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: '0.25rem' }}>Support Tickets</h1>
          <p style={{ color: 'var(--text-secondary)' }}>Manage support requests and operational inquiries from client companies.</p>
        </div>
        <Button onClick={() => setIsCreateModalOpen(true)}>
          <Plus size={18} style={{ marginRight: '0.5rem' }} />
          Log Incident
        </Button>
      </header>
      
      {isLoading ? (
        <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>Loading support tickets...</div>
      ) : error ? (
        <div style={{ padding: '1rem', backgroundColor: '#fee2e2', color: '#991b1b', borderRadius: 'var(--radius-md)' }}>
          {error}
        </div>
      ) : data.length === 0 ? (
        <EmptyState 
          icon={LifeBuoy}
          title="No Tickets Found"
          description="There are currently no active support tickets."
          action={<Button onClick={() => setIsCreateModalOpen(true)}>Log First Ticket</Button>}
        />
      ) : (
        <div className="card" style={{ overflowX: 'auto', backgroundColor: '#fff', borderRadius: '8px', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }}>
          <table className="table" style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid #eee' }}>
                <th style={{ padding: '12px 16px' }}>Ticket ID</th>
                <th style={{ padding: '12px 16px' }}>Company</th>
                <th style={{ padding: '12px 16px' }}>Subject</th>
                <th style={{ padding: '12px 16px' }}>Priority</th>
                <th style={{ padding: '12px 16px' }}>Status</th>
                <th style={{ padding: '12px 16px', textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {data.map(ticket => (
                <tr key={ticket.id || ticket._id} style={{ borderBottom: '1px solid #f9f9f9' }}>
                  <td style={{ padding: '12px 16px', fontWeight: 500, color: 'var(--text-secondary)', fontFamily: 'monospace' }}>
                    {ticket.id}
                  </td>
                  <td style={{ padding: '12px 16px', fontWeight: 500 }}>{ticket.company}</td>
                  <td style={{ padding: '12px 16px' }}>{ticket.subject}</td>
                  <td style={{ padding: '12px 16px' }}>
                    <Badge variant={ticket.priority === 'Critical' || ticket.priority === 'High' ? 'danger' : 'gray'}>
                      {ticket.priority}
                    </Badge>
                  </td>
                  <td style={{ padding: '12px 16px' }}>
                    <Badge variant={ticket.status === 'Resolved' || ticket.status === 'Closed' ? 'success' : 'primary'}>
                      {ticket.status}
                    </Badge>
                  </td>
                  <td style={{ padding: '12px 16px', textAlign: 'right' }}>
                    <Button variant="ghost" size="sm" onClick={() => handleViewTicket(ticket)}>
                      View
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* View & Update Ticket Modal */}
      {selectedTicket && (
        <Modal 
          isOpen={isDetailModalOpen} 
          onClose={() => setIsDetailModalOpen(false)} 
          title={`Ticket Details: ${selectedTicket.id}`}
        >
          <form onSubmit={handleUpdateTicket} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            <div style={{ backgroundColor: 'var(--bg-secondary)', padding: '1rem', borderRadius: 'var(--radius-md)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Company</span>
                <span style={{ fontWeight: 600 }}>{selectedTicket.company}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Subject</span>
                <span style={{ fontWeight: 600 }}>{selectedTicket.subject}</span>
              </div>
              {selectedTicket.createdAt && (
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>Date Reported</span>
                  <span style={{ fontSize: '0.85rem' }}>{new Date(selectedTicket.createdAt).toLocaleString()}</span>
                </div>
              )}
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 500, marginBottom: '0.35rem' }}>
                Description & Inbound Message
              </label>
              <div style={{ backgroundColor: '#fff', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)', padding: '0.85rem', fontSize: '0.875rem', maxHeight: '140px', overflowY: 'auto', whiteSpace: 'pre-wrap', color: 'var(--text-secondary)' }}>
                {selectedTicket.description || 'No additional details provided.'}
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 500, marginBottom: '0.35rem' }}>Status</label>
                <select 
                  value={statusVal} 
                  onChange={e => setStatusVal(e.target.value)}
                  style={{ width: '100%', padding: '0.625rem', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)', fontFamily: 'inherit' }}
                >
                  <option value="Open">Open</option>
                  <option value="In Progress">In Progress</option>
                  <option value="Resolved">Resolved</option>
                  <option value="Closed">Closed</option>
                </select>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 500, marginBottom: '0.35rem' }}>Priority</label>
                <select 
                  value={priorityVal} 
                  onChange={e => setPriorityVal(e.target.value)}
                  style={{ width: '100%', padding: '0.625rem', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)', fontFamily: 'inherit' }}
                >
                  <option value="Low">Low</option>
                  <option value="Medium">Medium</option>
                  <option value="High">High</option>
                  <option value="Critical">Critical</option>
                </select>
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 500, marginBottom: '0.35rem' }}>
                Resolution / Administrative Note (Optional)
              </label>
              <textarea 
                value={resolutionNote}
                onChange={e => setResolutionNote(e.target.value)}
                placeholder="Enter internal note or resolution actions taken..."
                rows={3}
                style={{ width: '100%', padding: '0.625rem', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)', fontFamily: 'inherit', fontSize: '0.875rem' }}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.5rem' }}>
              <Button variant="secondary" type="button" onClick={() => setIsDetailModalOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={isUpdating}>
                {isUpdating ? 'Saving...' : 'Update Ticket'}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Create Ticket Modal */}
      <Modal 
        isOpen={isCreateModalOpen} 
        onClose={() => setIsCreateModalOpen(false)} 
        title="Log Support Incident"
      >
        <form onSubmit={handleCreateTicket} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <Input 
            label="Client Organization" 
            required 
            value={createForm.company} 
            onChange={e => setCreateForm({ ...createForm, company: e.target.value })} 
            placeholder="e.g. Acme Corp"
          />
          <Input 
            label="Issue Subject" 
            required 
            value={createForm.subject} 
            onChange={e => setCreateForm({ ...createForm, subject: e.target.value })} 
            placeholder="e.g. Inbound OCR Timeout during batch upload"
          />
          <div>
            <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 500, marginBottom: '0.35rem' }}>Priority</label>
            <select 
              value={createForm.priority} 
              onChange={e => setCreateForm({ ...createForm, priority: e.target.value })}
              style={{ width: '100%', padding: '0.625rem', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)', fontFamily: 'inherit' }}
            >
              <option value="Low">Low</option>
              <option value="Medium">Medium</option>
              <option value="High">High</option>
              <option value="Critical">Critical</option>
            </select>
          </div>
          <div>
            <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 500, marginBottom: '0.35rem' }}>Issue Description</label>
            <textarea 
              value={createForm.description}
              onChange={e => setCreateForm({ ...createForm, description: e.target.value })}
              placeholder="Describe the problem, impacted workflows, or error messages..."
              rows={4}
              style={{ width: '100%', padding: '0.625rem', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)', fontFamily: 'inherit', fontSize: '0.875rem' }}
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1rem' }}>
            <Button variant="secondary" type="button" onClick={() => setIsCreateModalOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={isCreating}>
              {isCreating ? 'Creating...' : 'Submit Ticket'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
