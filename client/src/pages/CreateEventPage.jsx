import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiRequest, uploadMediaFile } from '../api/client';

export default function CreateEventPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    title: '',
    slug: '',
    description: '',
    category: 'Tech & Hackathon',
    eventDate: '',
    startTime: '10:00',
    endTime: '17:00',
    mode: 'OFFLINE',
    venue: '',
    organizerDetails: '',
    contactInfo: '',
    promoVideoUrl: ''
  });
  const [bannerMediaId, setBannerMediaId] = useState(null);
  const [logoMediaId, setLogoMediaId] = useState(null);
  const [bannerPreview, setBannerPreview] = useState('');
  const [logoPreview, setLogoPreview] = useState('');
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleImageUpload = async (e, type) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setUploading(true);
    try {
      const uploaded = await uploadMediaFile(file);
      if (type === 'banner') {
        setBannerMediaId(uploaded.id);
        setBannerPreview(URL.createObjectURL(file));
      } else {
        setLogoMediaId(uploaded.id);
        setLogoPreview(URL.createObjectURL(file));
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const data = await apiRequest('/api/events', {
        method: 'POST',
        body: { ...form, bannerMediaId, logoMediaId }
      });
      navigate(`/events/${data.event.id}?tab=landing`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container py-4">
      <div className="row justify-content-center">
        <div className="col-lg-9">
          <div className="eh-card p-4 p-md-5">
            <h2 className="fw-bold mb-1">Step 1: Create New Event</h2>
            <p className="text-muted mb-4">
              Enter your core event details. Next, you&apos;ll customize the landing page, registration form, and tickets.
            </p>

            {error && <div className="alert alert-danger">{error}</div>}

            <form onSubmit={handleSubmit}>
              <div className="row g-3">
                <div className="col-md-8">
                  <label className="form-label fw-semibold">Event Name *</label>
                  <input
                    type="text"
                    name="title"
                    className="form-control"
                    value={form.title}
                    onChange={handleChange}
                    placeholder="e.g., TechFest 2027"
                    required
                  />
                </div>

                <div className="col-md-4">
                  <label className="form-label fw-semibold">Category *</label>
                  <select name="category" className="form-select" value={form.category} onChange={handleChange}>
                    <option value="Tech & Hackathon">Tech &amp; Hackathon</option>
                    <option value="Workshop & Seminar">Workshop &amp; Seminar</option>
                    <option value="Conference & Summit">Conference &amp; Summit</option>
                    <option value="Cultural & Fest">Cultural &amp; Fest</option>
                    <option value="Sports & Fitness">Sports &amp; Fitness</option>
                    <option value="Community Meetup">Community Meetup</option>
                  </select>
                </div>

                <div className="col-12">
                  <label className="form-label fw-semibold">Custom Public URL Slug (optional)</label>
                  <div className="input-group">
                    <span className="input-group-text">/event/</span>
                    <input
                      type="text"
                      name="slug"
                      className="form-control"
                      value={form.slug}
                      onChange={handleChange}
                      placeholder="auto-generated-from-title"
                    />
                  </div>
                </div>

                <div className="col-12">
                  <label className="form-label fw-semibold">Event Description *</label>
                  <textarea
                    name="description"
                    className="form-control"
                    rows="3"
                    value={form.description}
                    onChange={handleChange}
                    placeholder="Describe what your event is about..."
                    required
                  />
                </div>

                <div className="col-md-4">
                  <label className="form-label fw-semibold">Event Date *</label>
                  <input
                    type="date"
                    name="eventDate"
                    className="form-control"
                    value={form.eventDate}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="col-md-4">
                  <label className="form-label fw-semibold">Start Time *</label>
                  <input
                    type="time"
                    name="startTime"
                    className="form-control"
                    value={form.startTime}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="col-md-4">
                  <label className="form-label fw-semibold">End Time *</label>
                  <input
                    type="time"
                    name="endTime"
                    className="form-control"
                    value={form.endTime}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="col-md-4">
                  <label className="form-label fw-semibold">Mode *</label>
                  <select name="mode" className="form-select" value={form.mode} onChange={handleChange}>
                    <option value="OFFLINE">Offline (In-Person)</option>
                    <option value="ONLINE">Online (Virtual)</option>
                  </select>
                </div>

                <div className="col-md-8">
                  <label className="form-label fw-semibold">
                    {form.mode === 'ONLINE' ? 'Meeting Platform / Joining Info *' : 'Venue / Location *'}
                  </label>
                  <input
                    type="text"
                    name="venue"
                    className="form-control"
                    value={form.venue}
                    onChange={handleChange}
                    placeholder={form.mode === 'ONLINE' ? 'Zoom / Google Meet (link sent on email)' : 'Main Auditorium, Campus'}
                    required
                  />
                </div>

                <div className="col-md-6">
                  <label className="form-label fw-semibold">Organizer Details</label>
                  <input
                    type="text"
                    name="organizerDetails"
                    className="form-control"
                    value={form.organizerDetails}
                    onChange={handleChange}
                    placeholder="Host team or department name"
                  />
                </div>

                <div className="col-md-6">
                  <label className="form-label fw-semibold">Contact Information *</label>
                  <input
                    type="text"
                    name="contactInfo"
                    className="form-control"
                    value={form.contactInfo}
                    onChange={handleChange}
                    placeholder="helpdesk@org.com / +91 9876543210"
                    required
                  />
                </div>

                <div className="col-md-6">
                  <label className="form-label fw-semibold">Event Banner Image</label>
                  <input type="file" className="form-control" accept="image/*" onChange={(e) => handleImageUpload(e, 'banner')} />
                  {bannerPreview && (
                    <img src={bannerPreview} alt="Banner" className="img-fluid rounded mt-2" style={{ maxHeight: 120 }} />
                  )}
                </div>

                <div className="col-md-6">
                  <label className="form-label fw-semibold">Event Logo</label>
                  <input type="file" className="form-control" accept="image/*" onChange={(e) => handleImageUpload(e, 'logo')} />
                  {logoPreview && (
                    <img src={logoPreview} alt="Logo" className="eh-avatar-logo border mt-2" />
                  )}
                </div>

                <div className="col-12">
                  <label className="form-label fw-semibold">Promotional Video Link (optional, Bonus)</label>
                  <input
                    type="url"
                    name="promoVideoUrl"
                    className="form-control"
                    value={form.promoVideoUrl}
                    onChange={handleChange}
                    placeholder="https://www.youtube.com/watch?v=..."
                  />
                </div>
              </div>

              <div className="d-flex justify-content-end gap-2 mt-4">
                <button type="button" className="btn btn-outline-secondary" onClick={() => navigate('/dashboard')}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary px-4 fw-semibold" disabled={submitting || uploading}>
                  {uploading ? 'Uploading Media...' : submitting ? 'Creating Event...' : 'Create & Open Builder'}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
