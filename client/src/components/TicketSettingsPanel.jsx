import React, { useState } from 'react';
import { apiRequest } from '../api/client';

export default function TicketSettingsPanel({ event, ticketCategories, onUpdated }) {
  const [categories, setCategories] = useState(
    ticketCategories?.length
      ? ticketCategories
      : [{ name: 'General Pass', description: 'Standard free entry', capacity: 100, registeredCount: 0 }]
  );
  const [maxRegistrations, setMaxRegistrations] = useState(event.maxRegistrations ?? '');
  const [registrationStart, setRegistrationStart] = useState(event.registrationStart ?? '');
  const [registrationEnd, setRegistrationEnd] = useState(event.registrationEnd ?? '');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  const addCategory = () => {
    setCategories((prev) => [
      ...prev,
      { name: '', description: '', capacity: 50, registeredCount: 0 }
    ]);
  };

  const updateCategory = (idx, patch) => {
    setCategories((prev) => prev.map((c, i) => (i === idx ? { ...c, ...patch } : c)));
  };

  const removeCategory = (idx) => {
    setCategories((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setFeedback({ type: '', message: '' });
    try {
      const data = await apiRequest(`/api/events/${event.id}/tickets`, {
        method: 'PUT',
        body: {
          categories,
          maxRegistrations: maxRegistrations === '' ? null : Number(maxRegistrations),
          registrationStart: registrationStart || null,
          registrationEnd: registrationEnd || null
        }
      });
      setCategories(data.ticketCategories);
      onUpdated(data.event, data.ticketCategories);
      setFeedback({ type: 'success', message: 'Ticket categories & registration window saved.' });
    } catch (err) {
      setFeedback({ type: 'danger', message: err.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave}>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div>
          <h5 className="fw-bold mb-0">Ticket Categories &amp; Capacity</h5>
          <small className="text-muted">All tickets are free. Control seat limits and registration dates.</small>
        </div>
        <button type="submit" className="btn btn-primary btn-sm px-3 fw-semibold" disabled={saving}>
          {saving ? 'Saving...' : 'Save Ticket Settings'}
        </button>
      </div>

      {feedback.message && <div className={`alert alert-${feedback.type} py-2`}>{feedback.message}</div>}

      <div className="row g-3 mb-4 border rounded-3 p-3 bg-light">
        <div className="col-md-4">
          <label className="form-label small fw-semibold">Max Overall Registrations (optional)</label>
          <input
            type="number"
            min="1"
            className="form-control form-control-sm"
            value={maxRegistrations}
            onChange={(e) => setMaxRegistrations(e.target.value)}
            placeholder="Sum of categories if blank"
          />
        </div>
        <div className="col-md-4">
          <label className="form-label small fw-semibold">Registration Start (optional)</label>
          <input
            type="datetime-local"
            className="form-control form-control-sm"
            value={registrationStart}
            onChange={(e) => setRegistrationStart(e.target.value)}
          />
        </div>
        <div className="col-md-4">
          <label className="form-label small fw-semibold">Registration End (optional)</label>
          <input
            type="datetime-local"
            className="form-control form-control-sm"
            value={registrationEnd}
            onChange={(e) => setRegistrationEnd(e.target.value)}
          />
        </div>
      </div>

      <div className="d-flex justify-content-between align-items-center mb-2">
        <h6 className="fw-bold mb-0">Ticket Categories</h6>
        <button type="button" className="btn btn-outline-primary btn-sm" onClick={addCategory}>
          + Add Category
        </button>
      </div>

      <div className="d-grid gap-3">
        {categories.map((cat, idx) => (
          <div key={cat.id || `new-${idx}`} className="border rounded-3 p-3 bg-white">
            <div className="row g-2 align-items-end">
              <div className="col-md-4">
                <label className="form-label small fw-semibold">Category Name *</label>
                <input
                  type="text"
                  className="form-control form-control-sm"
                  value={cat.name}
                  onChange={(e) => updateCategory(idx, { name: e.target.value })}
                  placeholder="e.g., Student Pass, VIP"
                  required
                />
              </div>
              <div className="col-md-4">
                <label className="form-label small fw-semibold">Short Description</label>
                <input
                  type="text"
                  className="form-control form-control-sm"
                  value={cat.description || ''}
                  onChange={(e) => updateCategory(idx, { description: e.target.value })}
                  placeholder="Who this pass is for"
                />
              </div>
              <div className="col-md-2">
                <label className="form-label small fw-semibold">Quantity *</label>
                <input
                  type="number"
                  min={Math.max(1, cat.registeredCount || 0)}
                  className="form-control form-control-sm"
                  value={cat.capacity}
                  onChange={(e) => updateCategory(idx, { capacity: Number(e.target.value) })}
                  required
                />
              </div>
              <div className="col-md-2 d-flex justify-content-between align-items-center">
                <span className="small text-muted">
                  Used: <strong>{cat.registeredCount || 0}</strong>
                </span>
                <button
                  type="button"
                  className="btn btn-outline-danger btn-sm"
                  disabled={categories.length <= 1 || (cat.registeredCount || 0) > 0}
                  title={(cat.registeredCount || 0) > 0 ? 'Cannot remove category with registrations' : 'Remove category'}
                  onClick={() => removeCategory(idx)}
                >
                  <i className="bi bi-trash"></i>
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </form>
  );
}
