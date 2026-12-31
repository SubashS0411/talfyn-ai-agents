import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { 
  LayoutDashboard, Building2, Users, Bot, 
  Activity, BookOpen, Cable, CreditCard, 
  HeartPulse, Shield, HeadphonesIcon, Settings, LogOut 
} from 'lucide-react';
import { showToast } from '../Toast/Toast';
import './AdminSidebar.css';

const navItems = [
  { name: 'Dashboard', path: '/admin/dashboard', icon: <LayoutDashboard size={20} /> },
  { name: 'Companies', path: '/admin/companies', icon: <Building2 size={20} /> },
  { name: 'Users', path: '/admin/users', icon: <Users size={20} /> },
  { name: 'AI Agents', path: '/admin/agents', icon: <Bot size={20} /> },
  { name: 'AI Activity', path: '/admin/ai-activity', icon: <Activity size={20} /> },
  { name: 'Knowledge Base', path: '/admin/knowledge', icon: <BookOpen size={20} /> },
  { name: 'Integrations', path: '/admin/integrations', icon: <Cable size={20} /> },
  { name: 'Plans & Usage', path: '/admin/plans', icon: <CreditCard size={20} /> },
  { name: 'System Health', path: '/admin/system-health', icon: <HeartPulse size={20} /> },
  { name: 'Audit Logs', path: '/admin/audit-logs', icon: <Shield size={20} /> },
  { name: 'Support', path: '/admin/support', icon: <HeadphonesIcon size={20} /> },
  { name: 'Settings', path: '/admin/settings', icon: <Settings size={20} /> },
];

export const AdminSidebar = () => {
  const navigate = useNavigate();

  const handleLogout = (e) => {
    e.preventDefault();
    localStorage.removeItem('token');
    localStorage.removeItem('talfyn_token');
    localStorage.removeItem('talfyn_role');
    localStorage.removeItem('talfyn_company_id');
    localStorage.removeItem('talfyn_email');
    showToast('info', 'Logged Out', 'You have been safely signed out.');
    navigate('/login');
  };

  return (
    <aside className="admin-sidebar">
      <div className="admin-sidebar-header">
        <div className="admin-sidebar-logo">
          <img src="/talfynailogo.png" alt="Talfyn AI Logo" />
          <h2>Super Admin</h2>
        </div>
      </div>
      
      <nav className="admin-sidebar-nav">
        {navItems.map((item) => (
          <NavLink 
            key={item.name} 
            to={item.path}
            className={({ isActive }) => `admin-nav-item ${isActive ? 'active' : ''}`}
          >
            <span className="admin-nav-icon">{item.icon}</span>
            <span className="admin-nav-label">{item.name}</span>
          </NavLink>
        ))}
      </nav>

      <div className="admin-sidebar-footer">
        <button 
          onClick={handleLogout} 
          className="admin-nav-item logout" 
          style={{ width: '100%', background: 'none', border: 'none', cursor: 'pointer', textAlign: 'left', font: 'inherit' }}
        >
          <span className="admin-nav-icon"><LogOut size={20} /></span>
          <span className="admin-nav-label">Logout</span>
        </button>
      </div>
    </aside>
  );
};
