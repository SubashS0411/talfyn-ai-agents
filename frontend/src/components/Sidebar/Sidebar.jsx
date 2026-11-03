import React, { useState, useEffect } from 'react';
import { NavLink } from 'react-router-dom';
import { 
  LayoutDashboard, Inbox, FileText, CreditCard, 
  ShieldAlert, Settings, LogOut, Users,
  Landmark, Banknote, PieChart, CheckSquare,
  FileStack, BookOpen, Cable, ListOrdered, HeartHandshake,
  AlertTriangle
} from 'lucide-react';
import './Sidebar.css';

const navItems = [
  { name: 'Dashboard', path: '/dashboard', icon: <LayoutDashboard size={20} /> },
  { name: 'Inbox', path: '/inbox', icon: <Inbox size={20} /> },
  { name: 'Approvals', path: '/approvals', icon: <CheckSquare size={20} /> },
  { name: 'Escalations', path: '/escalations', icon: <AlertTriangle size={20} /> },
  { name: 'Invoices', path: '/invoices', icon: <FileText size={20} /> },
  { name: 'Expenses', path: '/expenses', icon: <CreditCard size={20} /> },
  { name: 'Benefits Utilized', path: '/benefits-utilized', icon: <HeartHandshake size={20} /> },
  { name: 'Payments', path: '/payments', icon: <Banknote size={20} /> },
  { name: 'Bank Recon', path: '/bank-reconciliation', icon: <Landmark size={20} /> },
  { name: 'Reports', path: '/reports', icon: <PieChart size={20} /> },
  { name: 'Fraud & Risk', path: '/fraud-risk', icon: <ShieldAlert size={20} /> },
  { name: 'Documents', path: '/documents', icon: <FileStack size={20} /> },
  { name: 'Knowledge', path: '/knowledge', icon: <BookOpen size={20} /> },
  { name: 'Integrations', path: '/integrations', icon: <Cable size={20} /> },
  { name: 'Team', path: '/team', icon: <Users size={20} /> },
  { name: 'Audit Trail', path: '/audit', icon: <ListOrdered size={20} /> },
  { name: 'Settings', path: '/settings', icon: <Settings size={20} /> },
];

export const Sidebar = () => {
  const [companyName, setCompanyName] = useState('Loading...');

  useEffect(() => {
    const fetchCompany = async () => {
      try {
        const token = localStorage.getItem('token') || localStorage.getItem('talfyn_token');
        if (!token) {
          setCompanyName('Talfyn AI');
          return;
        }
        const res = await fetch('http://localhost:8000/api/company/me', {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        if (res.ok) {
          const data = await res.json();
          setCompanyName(data.name || 'Talfyn AI');
        } else {
          setCompanyName('Talfyn AI');
        }
      } catch (e) {
        setCompanyName('Talfyn AI');
      }
    };
    fetchCompany();
  }, []);

  return (
    <aside className="sidebar">
      <div className="sidebar-header">
        <div className="sidebar-logo">
          <img src="/talfynailogo.png" alt="Talfyn AI Logo" />
          <h2>Talfyn AI</h2>
        </div>
        <div className="sidebar-company-name">
          {companyName}
        </div>
      </div>
      
      <nav className="sidebar-nav">
        {navItems.map((item) => (
          <NavLink 
            key={item.name} 
            to={item.path}
            className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
          >
            <span className="nav-icon">{item.icon}</span>
            <span className="nav-label">{item.name}</span>
          </NavLink>
        ))}
      </nav>

      <div className="sidebar-footer">
        <NavLink to="/login" className="nav-item logout">
          <span className="nav-icon"><LogOut size={20} /></span>
          <span className="nav-label">Logout</span>
        </NavLink>
      </div>
    </aside>
  );
};
