import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Building2, User, CheckCircle } from 'lucide-react';
import { Button } from '../components/Button/Button';
import { Table } from '../components/Table/Table';
import { Modal } from '../components/Modal/Modal';
import { Input } from '../components/Input/Input';
import { Badge } from '../components/Badge/Badge';
import { EmptyState } from '../components/EmptyState/EmptyState';
import { showToast } from '../components/Toast/Toast';

export const AdminCompanies = () => {
  const navigate = useNavigate();
  const [companies, setCompanies] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  // Wizard state
  const [step, setStep] = useState(1);
  const [createdCompanyId, setCreatedCompanyId] = useState('');
  
  const [formData, setFormData] = useState({ 
    companyName: '', 
    maxEmployees: 10, 
    adminName: '', 
    adminPhone: '', 
    adminEmail: '', 
    adminPassword: '' 
  });

  const fetchCompanies = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const token = localStorage.getItem('token') || localStorage.getItem('talfyn_token');
      
      const res = await fetch('http://localhost:8000/api/admin/companies', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      if (!res.ok) throw new Error('Failed to fetch companies');
      
      const data = await res.json();
      setCompanies(data);
    } catch (err) {
      console.error(err);
      setError('Could not load companies. The backend service might be unavailable.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchCompanies();
  }, []);

  const handleNextStep = (e) => {
    e.preventDefault();
    setStep(2);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('talfyn_token');
      const res = await fetch('http://localhost:8000/api/admin/companies', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(formData)
      });
      
      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.error || 'Failed to create company');
      }
      
      const data = await res.json();
      setCreatedCompanyId(data.company.companyIdString || 'CMP-NEW');
      showToast('success', 'Company Created', `${formData.companyName} registered successfully.`);
      setStep(3); // Success step
      
      fetchCompanies(); // Refresh the list
    } catch (err) {
      showToast('error', 'Company Creation Failed', err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setTimeout(() => {
      setStep(1);
      setFormData({ companyName: '', maxEmployees: 10, adminName: '', adminPhone: '', adminEmail: '', adminPassword: '' });
      setCreatedCompanyId('');
    }, 300);
  };

  const columns = [
    { header: 'Company ID', accessor: 'companyIdString' },
    { header: 'Company Name', accessor: 'name' },
    { header: 'Max Employees', accessor: 'max_employees' },
    { header: 'Status', render: (row) => <Badge variant={row.status === 'active' ? 'success' : 'danger'}>{row.status ? row.status.toUpperCase() : 'ACTIVE'}</Badge> },
    { header: 'Date Added', render: (row) => new Date(row.createdAt).toLocaleDateString() },
    { header: 'Action', render: (row) => <Button variant="secondary" onClick={() => navigate(`/admin/companies/${row._id}`)}>View</Button> },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <div>
          <h1 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: '0.25rem' }}>Companies</h1>
          <p style={{ color: 'var(--text-secondary)' }}>Manage end-user organizations and their admin accounts.</p>
        </div>
        <Button onClick={() => setIsModalOpen(true)}>
          <Plus size={18} style={{ marginRight: '0.5rem' }} />
          Add Company
        </Button>
      </header>
      
      {isLoading ? (
        <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-secondary)' }}>Loading companies...</div>
      ) : error ? (
        <div style={{ padding: '1rem', backgroundColor: '#fee2e2', color: '#991b1b', borderRadius: 'var(--radius-md)' }}>
          {error}
        </div>
      ) : companies.length === 0 ? (
        <EmptyState 
          icon={Building2}
          title="No Companies Yet"
          description="You haven't onboarded any organizations to the platform. Create your first company to get started."
          action={<Button onClick={() => setIsModalOpen(true)}>Create Company Now</Button>}
        />
      ) : (
        <Table columns={columns} data={companies} />
      )}

      <Modal isOpen={isModalOpen} onClose={closeModal} title="Onboard New Company">
        {step === 1 && (
          <form onSubmit={handleNextStep} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
              <Building2 size={20} color="var(--brand-primary)" />
              <h3 style={{ fontSize: '1rem', fontWeight: 600 }}>Step 1: Company Details</h3>
            </div>
            <Input label="Company Name" required value={formData.companyName} onChange={e => setFormData({...formData, companyName: e.target.value})} />
            <Input label="Maximum Employees Allowed" type="number" required value={formData.maxEmployees} onChange={e => setFormData({...formData, maxEmployees: e.target.value})} />
            
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '1rem', marginTop: '1.5rem' }}>
              <Button variant="secondary" type="button" onClick={closeModal}>Cancel</Button>
              <Button type="submit">Next Step</Button>
            </div>
          </form>
        )}

        {step === 2 && (
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
              <User size={20} color="var(--brand-primary)" />
              <h3 style={{ fontSize: '1rem', fontWeight: 600 }}>Step 2: Company Admin Account</h3>
            </div>
            <Input label="Admin Full Name" required value={formData.adminName} onChange={e => setFormData({...formData, adminName: e.target.value})} />
            <Input label="Admin Phone Number" type="tel" required value={formData.adminPhone} onChange={e => setFormData({...formData, adminPhone: e.target.value})} />
            <Input label="Admin Email (Unique Username)" type="email" required value={formData.adminEmail} onChange={e => setFormData({...formData, adminEmail: e.target.value})} />
            <Input label="Admin Password" type="password" required value={formData.adminPassword} onChange={e => setFormData({...formData, adminPassword: e.target.value})} />
            
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '1.5rem' }}>
              <Button variant="secondary" type="button" onClick={() => setStep(1)} disabled={isSubmitting}>Back</Button>
              <Button type="submit" disabled={isSubmitting}>{isSubmitting ? 'Creating Company...' : 'Create Company & Admin'}</Button>
            </div>
          </form>
        )}

        {step === 3 && (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', padding: '2rem 0', gap: '1rem' }}>
            <CheckCircle size={48} color="var(--brand-success)" />
            <h3 style={{ fontSize: '1.25rem', fontWeight: 600 }}>Company Successfully Created!</h3>
            <p style={{ color: 'var(--text-secondary)' }}>The company and admin account have been successfully generated and saved to the system.</p>
            
            <div style={{ backgroundColor: '#f8fafc', border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)', padding: '1.5rem', width: '100%', marginTop: '1rem' }}>
              <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', marginBottom: '0.25rem' }}>Generated Company ID</p>
              <p style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--brand-primary)', letterSpacing: '1px' }}>{createdCompanyId}</p>
            </div>
            
            <div style={{ marginTop: '1.5rem', width: '100%' }}>
              <Button onClick={closeModal} style={{ width: '100%' }}>Close and Return to List</Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
