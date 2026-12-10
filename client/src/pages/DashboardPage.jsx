import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';

const STATUS_BADGE = {
  DRAFT: 'bg-secondary',
  PUBLISHED: 'bg-success',
  CLOSED: 'bg-warning text-dark',
  CANCELLED: 'bg-danger'
};

export default function DashboardPage() {
  const { organization } = useAuth();
  const [data, setData] = useState(null);
  const [activeTab, setActiveTab] = useState('upcoming');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const res = await apiRequest('/api/dashboard');
        setData(res);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading) {
    return (
      <div className="container py-5 text-center">
        <div className="spinner-border text-primary" />
        <p className="text-muted mt-2">Loading dashboard...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="container py-4">
        <div className="alert alert-danger">{error}</div>
      </div>
    );
  }

  const eventsToShow = activeTab === 'upcoming' ? data.upcomingEvents : data.pastEvents;

  return (
    <div className="container py-4">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
        <div>
          <h2 className="fw-bold mb-1">Welcome, {organization?.name}</h2>
          <p className="text-muted mb-0">Overview of your events and recent participant registrations.</p>
        </div>
        <Link to="/events/new" className="btn btn-primary px-4 py-2 fw-semibold">
          <i className="bi bi-plus-circle me-2"></i>Create New Event
        </Link>
      </div>

      {/* Summary Stats */}
      <div className="row g-3 mb-4">
        <div className="col-md-4">
          <div className="eh-stat-card bg-white p-4">
            <div className="text-muted small fw-semibold text-uppercase">Total Events Created</div>
            <div className="display-6 fw-bold text-dark mt-1">{data.stats.totalEvents}</div>
          </div>
        </div>
        <div className="col-md-4">
          <div className="eh-stat-card bg-white p-4">
            <div className="text-muted small fw-semibold text-uppercase">Active Published Events</div>
            <div className="display-6 fw-bold text-success mt-1">{data.stats.activeEvents}</div>
          </div>
        </div>
        <div className="col-md-4">
          <div className="eh-stat-card bg-white p-4">
            <div className="text-muted small fw-semibold text-uppercase">Total Registrations</div>
            <div className="display-6 fw-bold text-primary mt-1">{data.stats.totalRegistrations}</div>
          </div>
        </div>
      </div>

      <div className="row g-4">
        {/* Events List */}
        <div className="col-lg-8">
          <div className="eh-card p-4">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
              <h5 className="fw-bold mb-0">Your Events</h5>
              <ul className="nav nav-pills nav-sm">
                <li className="nav-item">
                  <button
                    type="button"
                    className={`nav-link py-1 px-3 ${activeTab === 'upcoming' ? 'active' : ''}`}
                    onClick={() => setActiveTab('upcoming')}
                  >
                    Upcoming ({data.upcomingEvents.length})
                  </button>
                </li>
                <li className="nav-item">
                  <button
                    type="button"
                    className={`nav-link py-1 px-3 ${activeTab === 'past' ? 'active' : ''}`}
                    onClick={() => setActiveTab('past')}
                  >
                    Past / Cancelled ({data.pastEvents.length})
                  </button>
                </li>
              </ul>
            </div>

            {eventsToShow.length === 0 ? (
              <div className="text-center py-5 text-muted">
                <i className="bi bi-calendar-x fs-1 d-block mb-2"></i>
                <p className="mb-3">
                  {activeTab === 'upcoming' ? 'No upcoming events yet.' : 'No past or cancelled events.'}
                </p>
                {activeTab === 'upcoming' && (
                  <Link to="/events/new" className="btn btn-outline-primary btn-sm">
                    Create Your First Event
                  </Link>
                )}
              </div>
            ) : (
              <div className="d-grid gap-3">
                {eventsToShow.map((ev) => (
                  <div key={ev.id} className="border rounded-3 p-3 d-flex flex-wrap justify-content-between align-items-center gap-3">
                    <div>
                      <div className="d-flex align-items-center gap-2 mb-1">
                        <span className={`badge ${STATUS_BADGE[ev.status] || 'bg-secondary'}`}>
                          {ev.status}
                        </span>
                        <span className="badge bg-light text-dark border">{ev.category}</span>
                        <span className="text-muted small">{ev.mode}</span>
                      </div>
                      <h6 className="fw-bold mb-1">{ev.title}</h6>
                      <div className="text-muted small">
                        <i className="bi bi-calendar3 me-1"></i>{ev.eventDate} ({ev.startTime} - {ev.endTime})
                        <span className="mx-2">|</span>
                        <i className="bi bi-people me-1"></i>{ev.registrationCount} / {ev.maxRegistrations || ev.totalCategoryCapacity} registered
                      </div>
                    </div>
                    <div className="d-flex gap-2">
                      {ev.status !== 'DRAFT' && (
                        <Link to={`/event/${ev.slug}`} target="_blank" className="btn btn-outline-secondary btn-sm">
                          <i className="bi bi-box-arrow-up-right me-1"></i>Public Page
                        </Link>
                      )}
                      <Link to={`/events/${ev.id}`} className="btn btn-primary btn-sm">
                        Manage &amp; Build
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Recent Registrations */}
        <div className="col-lg-4">
          <div className="eh-card p-4 h-100">
            <h5 className="fw-bold mb-3">Recent Registrations</h5>
            {data.recentRegistrations.length === 0 ? (
              <div className="text-center py-4 text-muted small">
                Registrations will appear here once visitors sign up for your events.
              </div>
            ) : (
              <div className="list-group list-group-flush">
                {data.recentRegistrations.map((reg) => (
                  <div key={reg.id} className="list-group-item px-0">
                    <div className="d-flex justify-content-between align-items-start">
                      <div>
                        <div className="fw-semibold">{reg.participantName}</div>
                        <div className="small text-muted">{reg.participantEmail}</div>
                        <div className="small text-primary mt-1">
                          <Link to={`/events/${reg.eventId}?tab=manage`} className="text-decoration-none">
                            {reg.eventTitle}
                          </Link>
                          {' · '}
                          <span className="text-dark">{reg.ticketCategoryName}</span>
                        </div>
                      </div>
                      <span className="badge bg-light text-dark border">{reg.registrationCode}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
