import React, { useState, useEffect } from 'react';
import { LifeBuoy } from 'lucide-react';
import { EmptyState } from '../components/EmptyState/EmptyState';

export const AdminSupport = () => {
  const [data, setData] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchData = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const token = localStorage.getItem('token');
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

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <header>
        <h1 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: '0.25rem' }}>Support Tickets</h1>
        <p style={{ color: 'var(--text-secondary)' }}>Manage support requests from companies.</p>
      </header>
      
      {isLoading ? (
        <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>Loading...</div>
      ) : error ? (
        <div style={{ padding: '1rem', backgroundColor: '#fee2e2', color: '#991b1b', borderRadius: 'var(--radius-md)' }}>
          {error}
        </div>
      ) : data.length === 0 ? (
        <EmptyState 
          icon={LifeBuoy}
          title="No Tickets Found"
          description="There are currently no support tickets."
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
                <tr key={ticket.id} style={{ borderBottom: '1px solid #f9f9f9' }}>
                  <td style={{ padding: '12px 16px', fontWeight: 500, color: 'var(--text-secondary)' }}>{ticket.id}</td>
                  <td style={{ padding: '12px 16px', fontWeight: 500 }}>{ticket.company}</td>
                  <td style={{ padding: '12px 16px' }}>{ticket.subject}</td>
                  <td style={{ padding: '12px 16px' }}>
                    <span className={`badge ${ticket.priority === 'High' ? 'badge-danger' : 'badge-gray'}`}>
                      {ticket.priority}
                    </span>
                  </td>
                  <td style={{ padding: '12px 16px' }}>
                    <span className={`badge ${ticket.status === 'Open' ? 'badge-primary' : 'badge-success'}`}>
                      {ticket.status}
                    </span>
                  </td>
                  <td style={{ padding: '12px 16px', textAlign: 'right' }}>
                    <button className="btn btn-ghost btn-sm">View</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
