import React, { useCallback, useEffect, useState } from 'react';
import { apiRequest, resolveMediaUrl } from '../api/client';

const API_BASE = import.meta.env.VITE_API_URL || '';

export default function EventManagementPanel({ event, ticketCategories }) {
  const [stats, setStats] = useState(null);
  const [participants, setParticipants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [ticketCategoryId, setTicketCategoryId] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [selectedParticipant, setSelectedParticipant] = useState(null);

  const buildQueryString = useCallback(() => {
    const params = new URLSearchParams();
    if (search.trim()) params.set('search', search.trim());
    if (ticketCategoryId) params.set('ticketCategoryId', ticketCategoryId);
    if (dateFrom) params.set('dateFrom', dateFrom);
    if (dateTo) params.set('dateTo', dateTo);
    return params.toString();
  }, [search, ticketCategoryId, dateFrom, dateTo]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const qs = buildQueryString();
      const data = await apiRequest(`/api/events/${event.id}/participants${qs ? `?${qs}` : ''}`);
      setStats(data.stats);
      setParticipants(data.participants);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [event.id, buildQueryString]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleExportCsv = () => {
    const qs = buildQueryString();
    window.open(`${API_BASE}/api/events/${event.id}/participants/export${qs ? `?${qs}` : ''}`, '_blank');
  };

  const maxDailyCount = Math.max(1, ...(stats?.timeline || []).map((t) => t.count));

  return (
    <div>
      {error && <div className="alert alert-danger py-2">{error}</div>}

      {/* Stats Summary */}
      {stats && (
        <>
          <div className="row g-3 mb-4">
            <div className="col-md-4">
              <div className="border rounded-3 p-3 bg-light">
                <div className="small text-muted fw-semibold">Total Registrations</div>
                <div className="fs-3 fw-bold text-primary">{stats.totalRegistrations}</div>
              </div>
            </div>
            <div className="col-md-4">
              <div className="border rounded-3 p-3 bg-light">
                <div className="small text-muted fw-semibold">Total Event Capacity</div>
                <div className="fs-3 fw-bold">{stats.totalCapacity}</div>
              </div>
            </div>
            <div className="col-md-4">
              <div className="border rounded-3 p-3 bg-light">
                <div className="small text-muted fw-semibold">Seats Remaining</div>
                <div className="fs-3 fw-bold text-success">{stats.seatsRemaining}</div>
              </div>
            </div>
          </div>

          {/* Ticket Category Breakdown + Timeline Chart */}
          <div className="row g-3 mb-4">
            <div className="col-lg-6">
              <div className="border rounded-3 p-3 h-100">
                <h6 className="fw-bold mb-3">Registrations by Ticket Category</h6>
                <div className="d-grid gap-3">
                  {stats.categories.map((c) => {
                    const pct = c.capacity > 0 ? Math.min(100, Math.round((c.registeredCount / c.capacity) * 100)) : 0;
                    return (
                      <div key={c.id}>
                        <div className="d-flex justify-content-between small mb-1">
                          <span className="fw-semibold">{c.name}</span>
                          <span className="text-muted">
                            {c.registeredCount} / {c.capacity} ({c.remaining} left)
                          </span>
                        </div>
                        <div className="progress" style={{ height: 8 }}>
                          <div className="progress-bar" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="col-lg-6">
              <div className="border rounded-3 p-3 h-100">
                <h6 className="fw-bold mb-3">Registrations Over Time</h6>
                {stats.timeline.length === 0 ? (
                  <p className="text-muted small mb-0">No registration trend data yet.</p>
                ) : (
                  <div className="d-flex align-items-end gap-2 pt-2" style={{ height: 120 }}>
                    {stats.timeline.map((pt) => (
                      <div key={pt.date} className="d-flex flex-column align-items-center flex-fill">
                        <small className="fw-bold text-primary mb-1">{pt.count}</small>
                        <div
                          className="bg-primary rounded-top w-100"
                          style={{ height: `${Math.max(12, Math.round((pt.count / maxDailyCount) * 70))}px`, maxWidth: 36 }}
                          title={`${pt.date}: ${pt.count} registration(s)`}
                        />
                        <small className="text-muted mt-1" style={{ fontSize: 10 }}>{pt.date.slice(5)}</small>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </>
      )}

      {/* Search & Filters */}
      <div className="border rounded-3 p-3 bg-light mb-3">
        <div className="row g-2 align-items-end">
          <div className="col-md-4">
            <label className="form-label small fw-semibold">Search Participants</label>
            <input
              type="text"
              className="form-control form-control-sm"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Name, email, phone, or Reg ID"
            />
          </div>
          <div className="col-md-3">
            <label className="form-label small fw-semibold">Ticket Category</label>
            <select
              className="form-select form-select-sm"
              value={ticketCategoryId}
              onChange={(e) => setTicketCategoryId(e.target.value)}
            >
              <option value="">All Categories</option>
              {(ticketCategories || []).map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div className="col-md-2">
            <label className="form-label small fw-semibold">From Date</label>
            <input type="date" className="form-control form-control-sm" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
          </div>
          <div className="col-md-2">
            <label className="form-label small fw-semibold">To Date</label>
            <input type="date" className="form-control form-control-sm" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
          </div>
          <div className="col-md-1 d-grid">
            <button type="button" className="btn btn-success btn-sm fw-semibold" onClick={handleExportCsv} title="Export CSV">
              <i className="bi bi-download me-1"></i>CSV
            </button>
          </div>
        </div>
      </div>

      {/* Participants Table */}
      {loading ? (
        <div className="text-center py-4">
          <div className="spinner-border spinner-border-sm text-primary" />
        </div>
      ) : participants.length === 0 ? (
        <div className="text-center py-5 border rounded-3 text-muted">
          No participants match your current filters.
        </div>
      ) : (
        <div className="table-responsive border rounded-3">
          <table className="table table-hover align-middle mb-0">
            <thead className="table-light">
              <tr>
                <th>Reg ID</th>
                <th>Name</th>
                <th>Email</th>
                <th>Phone</th>
                <th>Ticket</th>
                <th>Registered At</th>
                <th className="text-end">Details</th>
              </tr>
            </thead>
            <tbody>
              {participants.map((p) => (
                <tr key={p.id}>
                  <td><span className="badge bg-light text-dark border">{p.registrationCode}</span></td>
                  <td className="fw-semibold">{p.participantName}</td>
                  <td>{p.participantEmail}</td>
                  <td>{p.participantPhone}</td>
                  <td><span className="badge bg-primary-subtle text-primary">{p.ticketCategoryName}</span></td>
                  <td className="small text-muted">{new Date(p.createdAt).toLocaleString()}</td>
                  <td className="text-end">
                    <button
                      type="button"
                      className="btn btn-outline-primary btn-sm"
                      onClick={() => setSelectedParticipant(p)}
                    >
                      View
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Participant Detail Modal */}
      {selectedParticipant && (
        <div className="modal d-block bg-dark bg-opacity-50" tabIndex="-1" onClick={() => setSelectedParticipant(null)}>
          <div className="modal-dialog modal-dialog-centered" onClick={(e) => e.stopPropagation()}>
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title fw-bold">
                  Participant Details — {selectedParticipant.registrationCode}
                </h5>
                <button type="button" className="btn-close" onClick={() => setSelectedParticipant(null)}></button>
              </div>
              <div className="modal-body">
                <div className="mb-3">
                  <span className="badge bg-primary me-2">{selectedParticipant.ticketCategoryName}</span>
                  <span className="small text-muted">
                    Registered {new Date(selectedParticipant.createdAt).toLocaleString()}
                  </span>
                </div>
                <dl className="row mb-0">
                  {(event.formSchema || []).map((field) => {
                    const raw = selectedParticipant.responses?.[field.id];
                    const isFileObj = raw && typeof raw === 'object' && raw.url;
                    const formatted = Array.isArray(raw) ? raw.join(', ') : (raw || '—');
                    return (
                      <React.Fragment key={field.id}>
                        <dt className="col-sm-5 text-muted small">{field.label}</dt>
                        <dd className="col-sm-7">
                          {isFileObj ? (
                            <a href={resolveMediaUrl(raw.url)} target="_blank" rel="noreferrer">
                              {raw.originalName || 'Download File'} <i className="bi bi-box-arrow-up-right ms-1"></i>
                            </a>
                          ) : (
                            String(formatted)
                          )}
                        </dd>
                      </React.Fragment>
                    );
                  })}
                </dl>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setSelectedParticipant(null)}>
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
