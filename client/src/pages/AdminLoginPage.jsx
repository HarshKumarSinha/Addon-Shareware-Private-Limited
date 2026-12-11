import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiRequest } from '../api/client';

export default function AdminLoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    apiRequest('/api/admin/me')
      .then(() => navigate('/admin', { replace: true }))
      .catch(() => {});
  }, [navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await apiRequest('/api/admin/login', {
        method: 'POST',
        body: { email: email.trim(), password }
      });
      navigate('/admin');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container py-5">
      <div className="row justify-content-center">
        <div className="col-md-6 col-lg-5">
          <div className="eh-card p-4 p-md-5 border-top border-4 border-dark">
            <span className="badge bg-dark mb-2">Platform Owner</span>
            <h2 className="fw-bold mb-1">Admin Portal Login</h2>
            <p className="text-muted mb-4">Manage organizations, monitor events, and oversee registrations.</p>

            {error && <div className="alert alert-danger py-2">{error}</div>}

            <form onSubmit={handleSubmit}>
              <div className="mb-3">
                <label className="form-label fw-semibold">Admin Email</label>
                <input
                  type="email"
                  className="form-control"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@eventhub.local"
                  required
                />
              </div>
              <div className="mb-4">
                <label className="form-label fw-semibold">Admin Password</label>
                <input
                  type="password"
                  className="form-control"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter admin password"
                  required
                />
              </div>
              <button type="submit" className="btn btn-dark w-100 py-2 fw-semibold" disabled={submitting}>
                {submitting ? 'Signing in...' : 'Sign In as Admin'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
