import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { apiRequest, resolveMediaUrl, uploadMediaFile } from '../api/client';
import LandingPageBuilder from '../components/LandingPageBuilder';
import FormBuilder from '../components/FormBuilder';
import TicketSettingsPanel from '../components/TicketSettingsPanel';
import EventManagementPanel from '../components/EventManagementPanel';

const STATUS_BADGE = {
  DRAFT: 'bg-secondary',
  PUBLISHED: 'bg-success',
  CLOSED: 'bg-warning text-dark',
  CANCELLED: 'bg-danger'
};

export default function EventWorkspacePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') || 'details';

  const [event, setEvent] = useState(null);
  const [ticketCategories, setTicketCategories] = useState([]);
  const [detailsForm, setDetailsForm] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionMsg, setActionMsg] = useState('');
  const [savingDetails, setSavingDetails] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const data = await apiRequest(`/api/events/${id}`);
        setEvent(data.event);
        setTicketCategories(data.ticketCategories);
        setDetailsForm({
          title: data.event.title,
          slug: data.event.slug,
          description: data.event.description,
          category: data.event.category,
          eventDate: data.event.eventDate,
          startTime: data.event.startTime,
          endTime: data.event.endTime,
          mode: data.event.mode,
          venue: data.event.venue,
          organizerDetails: data.event.organizerDetails || '',
          contactInfo: data.event.contactInfo,
          bannerMediaId: data.event.bannerMediaId,
          logoMediaId: data.event.logoMediaId,
          promoVideoUrl: data.event.promoVideoUrl || ''
        });
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  const setTab = (tab) => {
    setSearchParams({ tab });
  };

  const handleStatusChange = async (nextStatus) => {
    setActionMsg('');
    setError('');
    try {
      await apiRequest(`/api/events/${id}/status`, {
        method: 'PATCH',
        body: { status: nextStatus }
      });
      setEvent((prev) => ({ ...prev, status: nextStatus }));
      setActionMsg(`Event status changed to ${nextStatus}.`);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDeleteEvent = async () => {
    if (!window.confirm('Delete this event and all its registrations permanently?')) return;
    try {
      await apiRequest(`/api/events/${id}`, { method: 'DELETE' });
      navigate('/dashboard');
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDetailsSave = async (e) => {
    e.preventDefault();
    setSavingDetails(true);
    setActionMsg('');
    setError('');
    try {
      const data = await apiRequest(`/api/events/${id}`, {
        method: 'PUT',
        body: detailsForm
      });
      setEvent(data.event);
      setActionMsg('Event basic details updated.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingDetails(false);
    }
  };

  const handleMediaReplace = async (file, key) => {
    if (!file) return;
    try {
      const uploaded = await uploadMediaFile(file);
      setDetailsForm((prev) => ({ ...prev, [key]: uploaded.id }));
    } catch (err) {
      setError(err.message);
    }
  };

  const copyPublicLink = async () => {
    const url = `${window.location.origin}/event/${event.slug}`;
    await navigator.clipboard.writeText(url);
    setActionMsg(`Copied public link: ${url}`);
  };

  if (loading) {
    return (
      <div className="container py-5 text-center">
        <div className="spinner-border text-primary" />
      </div>
    );
  }

  if (!event) {
    return (
      <div className="container py-4">
        <div className="alert alert-danger">{error || 'Event not found.'}</div>
        <Link to="/dashboard" className="btn btn-outline-primary btn-sm">Back to Dashboard</Link>
      </div>
    );
  }

  return (
    <div className="container py-4">
      {/* Header Bar */}
      <div className="eh-card p-4 mb-4">
        <div className="d-flex flex-wrap justify-content-between align-items-start gap-3">
          <div>
            <div className="d-flex align-items-center gap-2 mb-1">
              <Link to="/dashboard" className="text-decoration-none small text-muted">
                <i className="bi bi-arrow-left me-1"></i>Dashboard
              </Link>
              <span className="text-muted">/</span>
              <span className={`badge ${STATUS_BADGE[event.status]}`}>{event.status}</span>
            </div>
            <h3 className="fw-bold mb-1">{event.title}</h3>
            <div className="small text-muted">
              Public URL: <code>/event/{event.slug}</code>
              {event.status !== 'DRAFT' && (
                <>
                  {' '}
                  <button type="button" className="btn btn-link btn-sm p-0 ms-2" onClick={copyPublicLink}>
                    Copy Link
                  </button>
                  {' · '}
                  <Link to={`/event/${event.slug}`} target="_blank">Open Public Page</Link>
                </>
              )}
            </div>
          </div>

          <div className="d-flex flex-wrap gap-2">
            {event.status !== 'PUBLISHED' ? (
              <button type="button" className="btn btn-success btn-sm px-3 fw-semibold" onClick={() => handleStatusChange('PUBLISHED')}>
                <i className="bi bi-rocket-takeoff me-1"></i>Publish Event
              </button>
            ) : (
              <>
                <button type="button" className="btn btn-outline-warning btn-sm" onClick={() => handleStatusChange('CLOSED')}>
                  Close Registrations
                </button>
                <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => handleStatusChange('DRAFT')}>
                  Unpublish
                </button>
              </>
            )}
            {event.status !== 'CANCELLED' && (
              <button type="button" className="btn btn-outline-danger btn-sm" onClick={() => handleStatusChange('CANCELLED')}>
                Cancel Event
              </button>
            )}
            <button type="button" className="btn btn-danger btn-sm" onClick={handleDeleteEvent}>
              Delete
            </button>
          </div>
        </div>

        {error && <div className="alert alert-danger mt-3 mb-0 py-2">{error}</div>}
        {actionMsg && <div className="alert alert-success mt-3 mb-0 py-2">{actionMsg}</div>}
      </div>

      {/* Step Tabs */}
      <ul className="nav nav-tabs mb-4">
        <li className="nav-item">
          <button type="button" className={`nav-link ${activeTab === 'details' ? 'active fw-semibold' : ''}`} onClick={() => setTab('details')}>
            1. Basic Details
          </button>
        </li>
        <li className="nav-item">
          <button type="button" className={`nav-link ${activeTab === 'landing' ? 'active fw-semibold' : ''}`} onClick={() => setTab('landing')}>
            2. Landing Page Builder
          </button>
        </li>
        <li className="nav-item">
          <button type="button" className={`nav-link ${activeTab === 'form' ? 'active fw-semibold' : ''}`} onClick={() => setTab('form')}>
            3. Registration Form
          </button>
        </li>
        <li className="nav-item">
          <button type="button" className={`nav-link ${activeTab === 'tickets' ? 'active fw-semibold' : ''}`} onClick={() => setTab('tickets')}>
            4. Tickets &amp; Capacity
          </button>
        </li>
        <li className="nav-item">
          <button type="button" className={`nav-link ${activeTab === 'manage' ? 'active fw-semibold' : ''}`} onClick={() => setTab('manage')}>
            5. Participants &amp; Stats
          </button>
        </li>
      </ul>

      <div className="eh-card p-4">
        {activeTab === 'details' && detailsForm && (
          <form onSubmit={handleDetailsSave}>
            <div className="d-flex justify-content-between align-items-center mb-3">
              <h5 className="fw-bold mb-0">Edit Event Details</h5>
              <button type="submit" className="btn btn-primary btn-sm px-3 fw-semibold" disabled={savingDetails}>
                {savingDetails ? 'Saving...' : 'Save Details'}
              </button>
            </div>
            <div className="row g-3">
              <div className="col-md-6">
                <label className="form-label small fw-semibold">Event Title</label>
                <input
                  type="text"
                  className="form-control"
                  value={detailsForm.title}
                  onChange={(e) => setDetailsForm((p) => ({ ...p, title: e.target.value }))}
                  required
                />
              </div>
              <div className="col-md-3">
                <label className="form-label small fw-semibold">URL Slug</label>
                <input
                  type="text"
                  className="form-control"
                  value={detailsForm.slug}
                  onChange={(e) => setDetailsForm((p) => ({ ...p, slug: e.target.value }))}
                  required
                />
              </div>
              <div className="col-md-3">
                <label className="form-label small fw-semibold">Category</label>
                <input
                  type="text"
                  className="form-control"
                  value={detailsForm.category}
                  onChange={(e) => setDetailsForm((p) => ({ ...p, category: e.target.value }))}
                  required
                />
              </div>
              <div className="col-12">
                <label className="form-label small fw-semibold">Description</label>
                <textarea
                  className="form-control"
                  rows="3"
                  value={detailsForm.description}
                  onChange={(e) => setDetailsForm((p) => ({ ...p, description: e.target.value }))}
                  required
                />
              </div>
              <div className="col-md-3">
                <label className="form-label small fw-semibold">Date</label>
                <input
                  type="date"
                  className="form-control"
                  value={detailsForm.eventDate}
                  onChange={(e) => setDetailsForm((p) => ({ ...p, eventDate: e.target.value }))}
                  required
                />
              </div>
              <div className="col-md-3">
                <label className="form-label small fw-semibold">Start Time</label>
                <input
                  type="time"
                  className="form-control"
                  value={detailsForm.startTime}
                  onChange={(e) => setDetailsForm((p) => ({ ...p, startTime: e.target.value }))}
                  required
                />
              </div>
              <div className="col-md-3">
                <label className="form-label small fw-semibold">End Time</label>
                <input
                  type="time"
                  className="form-control"
                  value={detailsForm.endTime}
                  onChange={(e) => setDetailsForm((p) => ({ ...p, endTime: e.target.value }))}
                  required
                />
              </div>
              <div className="col-md-3">
                <label className="form-label small fw-semibold">Mode</label>
                <select
                  className="form-select"
                  value={detailsForm.mode}
                  onChange={(e) => setDetailsForm((p) => ({ ...p, mode: e.target.value }))}
                >
                  <option value="OFFLINE">Offline</option>
                  <option value="ONLINE">Online</option>
                </select>
              </div>
              <div className="col-md-6">
                <label className="form-label small fw-semibold">Venue / Location</label>
                <input
                  type="text"
                  className="form-control"
                  value={detailsForm.venue}
                  onChange={(e) => setDetailsForm((p) => ({ ...p, venue: e.target.value }))}
                  required
                />
              </div>
              <div className="col-md-6">
                <label className="form-label small fw-semibold">Contact Info</label>
                <input
                  type="text"
                  className="form-control"
                  value={detailsForm.contactInfo}
                  onChange={(e) => setDetailsForm((p) => ({ ...p, contactInfo: e.target.value }))}
                  required
                />
              </div>
              <div className="col-md-6">
                <label className="form-label small fw-semibold">Replace Banner</label>
                <input type="file" className="form-control" accept="image/*" onChange={(e) => handleMediaReplace(e.target.files?.[0], 'bannerMediaId')} />
                {detailsForm.bannerMediaId && (
                  <img
                    src={resolveMediaUrl(`/api/media/${detailsForm.bannerMediaId}`)}
                    alt="Current banner"
                    className="img-fluid rounded mt-2"
                    style={{ maxHeight: 100 }}
                  />
                )}
              </div>
              <div className="col-md-6">
                <label className="form-label small fw-semibold">Replace Logo</label>
                <input type="file" className="form-control" accept="image/*" onChange={(e) => handleMediaReplace(e.target.files?.[0], 'logoMediaId')} />
                {detailsForm.logoMediaId && (
                  <img
                    src={resolveMediaUrl(`/api/media/${detailsForm.logoMediaId}`)}
                    alt="Current logo"
                    className="eh-avatar-logo border mt-2"
                  />
                )}
              </div>
              <div className="col-12">
                <label className="form-label small fw-semibold">Promotional Video Link (optional)</label>
                <input
                  type="url"
                  className="form-control"
                  value={detailsForm.promoVideoUrl}
                  onChange={(e) => setDetailsForm((p) => ({ ...p, promoVideoUrl: e.target.value }))}
                  placeholder="https://www.youtube.com/watch?v=..."
                />
              </div>
            </div>
          </form>
        )}

        {activeTab === 'landing' && (
          <LandingPageBuilder event={event} onEventUpdated={setEvent} />
        )}

        {activeTab === 'form' && (
          <FormBuilder event={event} onEventUpdated={setEvent} />
        )}

        {activeTab === 'tickets' && (
          <TicketSettingsPanel
            event={event}
            ticketCategories={ticketCategories}
            onUpdated={(updatedEvent, updatedCats) => {
              setEvent(updatedEvent);
              setTicketCategories(updatedCats);
            }}
          />
        )}

        {activeTab === 'manage' && (
          <EventManagementPanel event={event} ticketCategories={ticketCategories} />
        )}
      </div>
    </div>
  );
}
