import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../components/Button/Button';
import { Input } from '../components/Input/Input';
import { Lock, Mail, Loader2 } from 'lucide-react';
import { showToast } from '../components/Toast/Toast';
import './Login.css';

export const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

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
            <a href="#forgot" className="forgot-password">Forgot password?</a>
          </div>

          <Button type="submit" fullWidth className="login-submit-btn" disabled={loading}>
            {loading ? <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}><Loader2 className="spinner" size={18} /> Authenticating...</span> : 'Sign In'}
          </Button>
        </form>
        
        <div className="login-footer">
          <p>Secure financial access portal</p>
        </div>
      </div>
    </div>
  );
};
