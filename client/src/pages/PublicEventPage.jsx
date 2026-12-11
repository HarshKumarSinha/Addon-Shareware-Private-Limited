import React, { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import QRCode from 'qrcode';
import { apiRequest } from '../api/client';
import LandingPageRenderer from '../components/LandingPageRenderer';
import DynamicFormRenderer from '../components/DynamicFormRenderer';

export default function PublicEventPage() {
  const { slug } = useParams();
  const registerRef = useRef(null);

  const [event, setEvent] = useState(null);
  const [ticketCategories, setTicketCategories] = useState([]);
  const [availability, setAvailability] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [selectedCategoryId, setSelectedCategoryId] = useState(null);
  const [formValues, setFormValues] = useState({});
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [confirmation, setConfirmation] = useState(null);
  const [qrDataUrl, setQrDataUrl] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const data = await apiRequest(`/api/public/events/${slug}`);
        setEvent(data.event);
        setTicketCategories(data.ticketCategories);
        setAvailability(data.availability);
        const firstAvailable = data.ticketCategories.find((c) => c.remaining > 0);
        if (firstAvailable) setSelectedCategoryId(firstAvailable.id);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    })();
  }, [slug]);

  useEffect(() => {
    if (!confirmation?.registrationCode) return;
    QRCode.toDataURL(
      JSON.stringify({
        code: confirmation.registrationCode,
        event: confirmation.eventTitle,
        attendee: confirmation.participantName,
        ticket: confirmation.ticketCategoryName
      }),
      { width: 200, margin: 2 }
    )
      .then(setQrDataUrl)
      .catch(() => {});
  }, [confirmation]);

  const validateClientSide = () => {
    const errs = {};
    for (const field of event.formSchema || []) {
      const val = formValues[field.id];
      const empty =
        val === undefined ||
        val === null ||
        (typeof val === 'string' && val.trim() === '') ||
        (Array.isArray(val) && val.length === 0);

      if (field.required && empty) {
        errs[field.id] = `${field.label} is required.`;
      } else if (!empty && field.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(val).trim())) {
        errs[field.id] = 'Please enter a valid email address.';
      } else if (!empty && field.type === 'phone' && !/^[+\d\s()-]{7,20}$/.test(String(val).trim())) {
        errs[field.id] = 'Please enter a valid phone number.';
      } else if (!empty && ['short_text', 'long_text'].includes(field.type)) {
        const len = String(val).trim().length;
        if (field.minLength !== undefined && field.minLength !== '' && len < Number(field.minLength)) {
          errs[field.id] = `${field.label} must be at least ${field.minLength} characters.`;
        } else if (field.maxLength !== undefined && field.maxLength !== '' && len > Number(field.maxLength)) {
          errs[field.id] = `${field.label} must be at most ${field.maxLength} characters.`;
        }
      } else if (!empty && field.type === 'number') {
        const num = Number(val);
        if (field.min !== undefined && field.min !== '' && num < Number(field.min)) {
          errs[field.id] = `${field.label} must be at least ${field.min}.`;
        } else if (field.max !== undefined && field.max !== '' && num > Number(field.max)) {
          errs[field.id] = `${field.label} must be at most ${field.max}.`;
        }
      }
    }
    return errs;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError('');
    const clientErrors = validateClientSide();
    if (Object.keys(clientErrors).length > 0) {
      setFieldErrors(clientErrors);
      return;
    }
    if (!selectedCategoryId) {
      setSubmitError('Please select a ticket category.');
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      const data = await apiRequest(`/api/public/events/${slug}/register`, {
        method: 'POST',
        body: {
          ticketCategoryId: selectedCategoryId,
          responses: formValues
        }
      });
      setConfirmation(data.registration);
    } catch (err) {
      setSubmitError(err.message);
      if (err.data?.fieldErrors) {
        setFieldErrors(err.data.fieldErrors);
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="container py-5 text-center">
        <div className="spinner-border text-primary" />
        <p className="text-muted mt-2">Loading event page...</p>
      </div>
    );
  }

  if (error || !event) {
    return (
      <div className="container py-5">
        <div className="eh-card p-5 text-center">
          <i className="bi bi-calendar-x fs-1 text-danger d-block mb-2"></i>
          <h4 className="fw-bold">Event Unavailable</h4>
          <p className="text-muted mb-0">{error || 'This event could not be found.'}</p>
        </div>
      </div>
    );
  }

  if (confirmation) {
    return (
      <div className="container py-5">
        <div className="row justify-content-center">
          <div className="col-md-8 col-lg-6">
            <div className="eh-card p-4 p-md-5 text-center">
              <div className="text-success display-4 mb-2">
                <i className="bi bi-check-circle-fill"></i>
              </div>
              <h2 className="fw-bold mb-1">Registration Confirmed!</h2>
              <p className="text-muted mb-4">
                You are registered for <strong>{confirmation.eventTitle}</strong>.
              </p>

              <div className="border rounded-4 p-4 bg-light mb-4">
                <div className="small text-uppercase text-muted">Registration ID</div>
                <div className="fs-3 fw-bold text-primary mb-2">{confirmation.registrationCode}</div>
                <div className="badge bg-dark mb-3">{confirmation.ticketCategoryName}</div>

                {qrDataUrl && (
                  <div className="my-2">
                    <img src={qrDataUrl} alt="Ticket QR Code" className="border rounded bg-white p-2" />
                  </div>
                )}

                <div className="text-start small mt-3 d-grid gap-1">
                  <div><strong>Attendee:</strong> {confirmation.participantName}</div>
                  <div><strong>Email:</strong> {confirmation.participantEmail}</div>
                  <div><strong>Date:</strong> {confirmation.eventDate} ({confirmation.startTime} - {confirmation.endTime})</div>
                  <div><strong>Venue:</strong> {confirmation.venue} ({confirmation.mode})</div>
                </div>
              </div>

              {confirmation.emailPreviewUrl && (
                <div className="alert alert-info small text-start no-print">
                  <strong>Test Email Preview:</strong>{' '}
                  <a href={confirmation.emailPreviewUrl} target="_blank" rel="noreferrer">
                    View confirmation email in Ethereal
                  </a>
                </div>
              )}

              <div className="d-flex flex-wrap justify-content-center gap-2 no-print">
                {qrDataUrl && (
                  <a
                    href={qrDataUrl}
                    download={`ticket-${confirmation.registrationCode}.png`}
                    className="btn btn-primary"
                  >
                    <i className="bi bi-download me-1"></i>Download QR Ticket
                  </a>
                )}
                <button type="button" className="btn btn-outline-secondary" onClick={() => window.print()}>
                  <i className="bi bi-printer me-1"></i>Print Pass
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      <LandingPageRenderer
        event={event}
        config={event.landingPageConfig}
        onRegisterClick={() => registerRef.current?.scrollIntoView({ behavior: 'smooth' })}
      />

      {/* Registration Section */}
      <section ref={registerRef} id="register-section" className="bg-light border-top py-5">
        <div className="container">
          <div className="row justify-content-center">
            <div className="col-lg-8">
              <div className="eh-card p-4 p-md-5">
                <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4">
                  <div>
                    <h3 className="fw-bold mb-1">Register for {event.title}</h3>
                    <p className="text-muted mb-0">Free registration · Hosted by {event.organization?.name}</p>
                  </div>
                  <span className="badge bg-primary-subtle text-primary px-3 py-2">
                    {availability?.overallRemaining} total seat(s) left
                  </span>
                </div>

                {!availability?.registrationOpen ? (
                  <div className="alert alert-warning mb-0">
                    <i className="bi bi-exclamation-triangle-fill me-2"></i>
                    {availability?.closedReason || 'Registrations are currently closed.'}
                  </div>
                ) : (
                  <form onSubmit={handleSubmit} noValidate>
                    {submitError && <div className="alert alert-danger">{submitError}</div>}

                    {/* Ticket Categories */}
                    <h6 className="fw-bold mb-2">1. Select Ticket Category *</h6>
                    <div className="row g-2 mb-4">
                      {ticketCategories.map((cat) => {
                        const soldOut = cat.remaining <= 0;
                        const isSelected = selectedCategoryId === cat.id;
                        return (
                          <div key={cat.id} className="col-md-6">
                            <div
                              onClick={() => !soldOut && setSelectedCategoryId(cat.id)}
                              className={`border rounded-3 p-3 h-100 eh-ticket-option ${isSelected ? 'selected border-2' : ''} ${soldOut ? 'opacity-50 bg-light' : 'bg-white'}`}
                            >
                              <div className="d-flex justify-content-between align-items-center mb-1">
                                <span className="fw-bold">{cat.name}</span>
                                <span className={`badge ${soldOut ? 'bg-danger' : 'bg-success-subtle text-success'}`}>
                                  {soldOut ? 'Sold Out' : `${cat.remaining} left`}
                                </span>
                              </div>
                              {cat.description && <div className="small text-muted">{cat.description}</div>}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Dynamic Form */}
                    <h6 className="fw-bold mb-3">2. Participant Information</h6>
                    <DynamicFormRenderer
                      schema={event.formSchema}
                      values={formValues}
                      errors={fieldErrors}
                      eventSlug={slug}
                      onChange={(fieldId, val) => {
                        setFormValues((prev) => ({ ...prev, [fieldId]: val }));
                        if (fieldErrors[fieldId]) {
                          setFieldErrors((prev) => ({ ...prev, [fieldId]: '' }));
                        }
                      }}
                    />

                    <button
                      type="submit"
                      className="btn btn-primary btn-lg w-100 fw-semibold mt-4"
                      disabled={submitting}
                    >
                      {submitting ? 'Submitting Registration...' : 'Complete Free Registration'}
                    </button>
                  </form>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
