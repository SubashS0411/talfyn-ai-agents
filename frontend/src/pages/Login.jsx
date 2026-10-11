import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../components/Button/Button';
import { Input } from '../components/Input/Input';
import { Modal } from '../components/Modal/Modal';
import { Lock, Mail, Loader2, CheckCircle2 } from 'lucide-react';
import { showToast } from '../components/Toast/Toast';
import './Login.css';

export const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [isForgotOpen, setIsForgotOpen] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotSuccess, setForgotSuccess] = useState(false);
  const navigate = useNavigate();

  const handleForgotPassword = async (e) => {
    e.preventDefault();
    if (!forgotEmail) return;
    setForgotLoading(true);
    try {
      const res = await fetch('http://localhost:8000/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: forgotEmail })
      });
      const data = await res.json();
      setForgotSuccess(true);
      showToast('success', 'Reset Email Sent', data.message);
    } catch (err) {
      showToast('error', 'Error', err.message);
    } finally {
      setForgotLoading(false);
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    
    if (!email || !password) {
      setError('Please enter both email and password.');
      showToast('error', 'Login Failed', 'Please enter both email and password.');
      return;
    }

    setLoading(true);

    try {
      const response = await fetch('http://127.0.0.1:8000/api/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
          username: email,
          password: password,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || 'Login failed');
      }

      showToast('success', 'Login Successful', `Welcome back, ${data.role}`);

      // Store token securely
      localStorage.setItem('talfyn_token', data.access_token);
      localStorage.setItem('token', data.access_token); // Backwards compatibility for all components
      localStorage.setItem('talfyn_role', data.role);
      
      // Role-based routing
      if (data.role === 'Super Admin') {
        navigate('/admin/dashboard'); // Super admin path
      } else {
        navigate('/dashboard'); // Company portal path
      }
    } catch (err) {
      setError(err.message || 'Unable to connect to the server.');
      showToast('error', 'Authentication Error', err.message || 'Unable to connect to the server.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-container">
      <div className="login-card">
        <div className="login-header">
          <div className="login-logo">
            <img src="/talfynailogo.png" alt="Talfyn AI Logo" style={{ height: '48px', width: 'auto' }} />
            <h1>Talfyn AI</h1>
          </div>
          <p className="login-subtitle">Sign in to your financial operations platform</p>
        </div>

        <form className="login-form" onSubmit={handleLogin}>
          {error && <div className="login-error-banner">{error}</div>}
          
          <div className="input-with-icon">
            <Mail className="input-icon" size={18} />
            <Input 
              label="Email Address" 
              id="email" 
              type="email" 
              placeholder="name@company.com" 
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              disabled={loading}
            />
          </div>

          <div className="input-with-icon">
            <Lock className="input-icon" size={18} />
            <Input 
              label="Password" 
              id="password" 
              type="password" 
              placeholder="••••••••" 
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              disabled={loading}
            />
          </div>
          
          <div className="login-options">
            <label className="remember-me">
              <input type="checkbox" disabled={loading} />
              <span>Remember me</span>
            </label>
            <button 
              type="button" 
              onClick={() => { setIsForgotOpen(true); setForgotSuccess(false); setForgotEmail(''); }} 
              className="forgot-password"
              style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
            >
              Forgot password?
            </button>
          </div>

          <Button type="submit" fullWidth className="login-submit-btn" disabled={loading}>
            {loading ? <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}><Loader2 className="spinner" size={18} /> Authenticating...</span> : 'Sign In'}
          </Button>
        </form>
        
        <div className="login-footer">
          <p>Secure financial access portal</p>
        </div>
      </div>

      <Modal isOpen={isForgotOpen} onClose={() => setIsForgotOpen(false)} title="Reset Password">
        {forgotSuccess ? (
          <div style={{ textAlign: 'center', padding: '1.5rem 0' }}>
            <CheckCircle2 size={48} color="var(--brand-success)" style={{ margin: '0 auto 1rem' }} />
            <h3 style={{ fontSize: '1.1rem', fontWeight: 600, marginBottom: '0.5rem' }}>Instructions Sent!</h3>
            <p style={{ color: 'var(--text-secondary)', marginBottom: '1.5rem' }}>
              If your email is registered in Talfyn AI, you will receive password reset instructions shortly.
            </p>
            <Button onClick={() => setIsForgotOpen(false)} style={{ width: '100%' }}>
              Back to Sign In
            </Button>
          </div>
        ) : (
          <form onSubmit={handleForgotPassword} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
              Enter your corporate email address to receive password reset instructions.
            </p>
            <Input 
              label="Email Address" 
              type="email" 
              placeholder="name@company.com" 
              value={forgotEmail} 
              onChange={e => setForgotEmail(e.target.value)} 
              required 
            />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1rem' }}>
              <Button variant="secondary" type="button" onClick={() => setIsForgotOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={forgotLoading}>
                {forgotLoading ? 'Sending...' : 'Send Reset Link'}
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};
