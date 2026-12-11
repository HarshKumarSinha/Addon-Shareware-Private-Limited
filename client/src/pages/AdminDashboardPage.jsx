import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiRequest } from '../api/client';

const STATUS_BADGE = {
  DRAFT: 'bg-secondary',
  PUBLISHED: 'bg-success',
  CLOSED: 'bg-warning text-dark',
  CANCELLED: 'bg-danger'
};

export default function AdminDashboardPage() {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [tab, setTab] = useState('organizations');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const loadOverview = useCallback(async () => {
    try {
      const res = await apiRequest('/api/admin/overview');
      setData(res);
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        navigate('/admin/login', { replace: true });
      } else {
        setError(err.message);
      }
    } finally {
      setLoading(false);
    }
  }, [navigate]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const handleOrgToggle = async (org) => {
    setFeedback('');
    try {
      await apiRequest(`/api/admin/organizations/${org.id}/status`, {
        method: 'PATCH',
        body: { isActive: !org.isActive }
      });
      setFeedback(`Organization "${org.name}" ${!org.isActive ? 'activated' : 'deactivated'}.`);
      loadOverview();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleEventTakedown = async (ev) => {
    setFeedback('');
    const action = ev.status === 'CANCELLED' ? 'RESTORE' : 'TAKEDOWN';
    try {
      await apiRequest(`/api/admin/events/${ev.id}/takedown`, {
        method: 'PATCH',
        body: { action }
      });
      setFeedback(
        action === 'TAKEDOWN'
          ? `Event "${ev.title}" has been taken down.`
          : `Event "${ev.title}" restored to DRAFT.`
      );
      loadOverview();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleAdminLogout = async () => {
    await apiRequest('/api/admin/logout', { method: 'POST' });
    navigate('/admin/login');
  };

  if (loading) {
    return (
      <div className="container py-5 text-center">
        <div className="spinner-border text-dark" />
      </div>
    );
  }

  return (
    <div className="container py-4">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
        <div>
          <span className="badge bg-dark mb-1">Platform Admin</span>
          <h2 className="fw-bold mb-0">Platform Moderation &amp; Overview</h2>
        </div>
        <button type="button" className="btn btn-outline-dark btn-sm" onClick={handleAdminLogout}>
          Logout Admin
        </button>
      </div>

      {error && <div className="alert alert-danger py-2">{error}</div>}
      {feedback && <div className="alert alert-success py-2">{feedback}</div>}

      {data && (
        <>
          <div className="row g-3 mb-4">
            <div className="col-6 col-md-3">
              <div className="eh-stat-card bg-white p-3">
                <div className="small text-muted fw-semibold">Organizations</div>
                <div className="fs-3 fw-bold">
                  {data.stats.activeOrganizations} <small className="fs-6 text-muted">/ {data.stats.totalOrganizations} active</small>
                </div>
              </div>
            </div>
            <div className="col-6 col-md-3">
              <div className="eh-stat-card bg-white p-3">
                <div className="small text-muted fw-semibold">Total Events</div>
                <div className="fs-3 fw-bold">{data.stats.totalEvents}</div>
              </div>
            </div>
            <div className="col-6 col-md-3">
              <div className="eh-stat-card bg-white p-3">
                <div className="small text-muted fw-semibold">Published Events</div>
                <div className="fs-3 fw-bold text-success">{data.stats.publishedEvents}</div>
              </div>
            </div>
            <div className="col-6 col-md-3">
              <div className="eh-stat-card bg-white p-3">
                <div className="small text-muted fw-semibold">Platform Registrations</div>
                <div className="fs-3 fw-bold text-primary">{data.stats.totalRegistrations}</div>
              </div>
            </div>
          </div>

          <ul className="nav nav-tabs mb-3">
            <li className="nav-item">
              <button
                type="button"
                className={`nav-link ${tab === 'organizations' ? 'active fw-semibold' : ''}`}
                onClick={() => setTab('organizations')}
              >
                Organizations ({data.organizations.length})
              </button>
            </li>
            <li className="nav-item">
              <button
                type="button"
                className={`nav-link ${tab === 'events' ? 'active fw-semibold' : ''}`}
                onClick={() => setTab('events')}
              >
                All Events ({data.events.length})
              </button>
            </li>
          </ul>

          <div className="eh-card p-3">
            {tab === 'organizations' ? (
              <div className="table-responsive">
                <table className="table table-hover align-middle mb-0">
                  <thead className="table-light">
                    <tr>
                      <th>Organization</th>
                      <th>Email</th>
                      <th>Phone</th>
                      <th>Events</th>
                      <th>Registrations</th>
                      <th>Status</th>
                      <th className="text-end">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.organizations.map((org) => (
                      <tr key={org.id}>
                        <td className="fw-semibold">{org.name}</td>
                        <td>{org.email}</td>
                        <td>{org.phone}</td>
                        <td>{org.eventCount}</td>
                        <td>{org.registrationCount}</td>
                        <td>
                          <span className={`badge ${org.isActive ? 'bg-success' : 'bg-danger'}`}>
                            {org.isActive ? 'Active' : 'Deactivated'}
                          </span>
                        </td>
                        <td className="text-end">
                          <button
                            type="button"
                            className={`btn btn-sm ${org.isActive ? 'btn-outline-danger' : 'btn-outline-success'}`}
                            onClick={() => handleOrgToggle(org)}
                          >
                            {org.isActive ? 'Deactivate' : 'Activate'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="table-responsive">
                <table className="table table-hover align-middle mb-0">
                  <thead className="table-light">
                    <tr>
                      <th>Event</th>
                      <th>Organization</th>
                      <th>Date</th>
                      <th>Registrations</th>
                      <th>Status</th>
                      <th className="text-end">Moderation</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.events.map((ev) => (
                      <tr key={ev.id}>
                        <td>
                          <div className="fw-semibold">{ev.title}</div>
                          <small className="text-muted">/{ev.slug}</small>
                        </td>
                        <td>{ev.organizationName}</td>
                        <td>{ev.eventDate}</td>
                        <td>{ev.registrationCount} / {ev.totalCapacity}</td>
                        <td>
                          <span className={`badge ${STATUS_BADGE[ev.status]}`}>{ev.status}</span>
                        </td>
                        <td className="text-end d-flex justify-content-end gap-2">
                          {ev.status === 'PUBLISHED' && (
                            <Link to={`/event/${ev.slug}`} target="_blank" className="btn btn-outline-secondary btn-sm">
                              View
                            </Link>
                          )}
                          <button
                            type="button"
                            className={`btn btn-sm ${ev.status === 'CANCELLED' ? 'btn-outline-success' : 'btn-danger'}`}
                            onClick={() => handleEventTakedown(ev)}
                          >
                            {ev.status === 'CANCELLED' ? 'Restore' : 'Take Down'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
