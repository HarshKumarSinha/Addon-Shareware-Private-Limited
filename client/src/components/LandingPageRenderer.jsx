import React from 'react';
import { resolveMediaUrl } from '../api/client';

export default function LandingPageRenderer({ event, config, onRegisterClick }) {
  if (!event || !config) return null;

  const theme = config.theme || {};
  const primaryColor = theme.primaryColor || '#0d6efd';
  const accentColor = theme.accentColor || '#6610f2';
  const backgroundColor = theme.backgroundColor || '#ffffff';
  const fontFamily = theme.fontFamily || 'system-ui, sans-serif';
  const template = config.template || 'classic';
  const hero = config.hero || {};
  const sections = (config.sections || []).filter((s) => s.visible !== false);

  const bannerUrl = event.bannerUrl ? resolveMediaUrl(event.bannerUrl) : null;
  const logoUrl = event.logoUrl ? resolveMediaUrl(event.logoUrl) : null;

  const getEmbedVideoUrl = (url) => {
    if (!url) return null;
    try {
      const parsed = new URL(url);
      if (parsed.hostname.includes('youtube.com') && parsed.searchParams.get('v')) {
        return `https://www.youtube.com/embed/${parsed.searchParams.get('v')}`;
      }
      if (parsed.hostname.includes('youtu.be')) {
        return `https://www.youtube.com/embed/${parsed.pathname.slice(1)}`;
      }
      if (parsed.hostname.includes('vimeo.com')) {
        return `https://player.vimeo.com/video/${parsed.pathname.split('/').filter(Boolean).pop()}`;
      }
    } catch {
      return null;
    }
    return null;
  };
  const embedVideoUrl = getEmbedVideoUrl(event.promoVideoUrl);

  const renderSectionContent = (section) => {
    const data = section.data || {};
    switch (section.type) {
      case 'about':
        return <p className="lead fs-6 text-secondary mb-0" style={{ whiteSpace: 'pre-line' }}>{data.content}</p>;

      case 'schedule':
        return (
          <div className="d-grid gap-3">
            {(data.items || []).map((item, idx) => (
              <div key={idx} className="d-flex gap-3 align-items-start border-start border-3 ps-3" style={{ borderColor: primaryColor }}>
                <span className="badge text-white py-2 px-3" style={{ backgroundColor: primaryColor }}>
                  {item.time || 'TBA'}
                </span>
                <div>
                  <h6 className="fw-bold mb-1">{item.title}</h6>
                  {item.description && <p className="text-muted small mb-0">{item.description}</p>}
                </div>
              </div>
            ))}
          </div>
        );

      case 'speakers':
        return (
          <div className="row g-3">
            {(data.items || []).map((sp, idx) => (
              <div key={idx} className="col-md-6 col-lg-4">
                <div className="border rounded-3 p-3 h-100 bg-white">
                  <div className="d-flex align-items-center gap-3 mb-2">
                    {sp.photoMediaId ? (
                      <img
                        src={resolveMediaUrl(`/api/media/${sp.photoMediaId}`)}
                        alt={sp.name}
                        className="rounded-circle"
                        style={{ width: 52, height: 52, objectFit: 'cover' }}
                      />
                    ) : (
                      <div
                        className="rounded-circle text-white d-flex align-items-center justify-content-center fw-bold"
                        style={{ width: 52, height: 52, backgroundColor: primaryColor }}
                      >
                        {(sp.name || 'S').charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div>
                      <div className="fw-bold">{sp.name}</div>
                      <div className="small text-muted">{sp.role}</div>
                    </div>
                  </div>
                  {sp.bio && <p className="small text-secondary mb-0">{sp.bio}</p>}
                </div>
              </div>
            ))}
          </div>
        );

      case 'sponsors':
        return (
          <div className="row g-3">
            {(data.items || []).map((sp, idx) => (
              <div key={idx} className="col-6 col-md-4">
                <div className="border rounded-3 p-3 text-center bg-white h-100">
                  {sp.logoMediaId && (
                    <img
                      src={resolveMediaUrl(`/api/media/${sp.logoMediaId}`)}
                      alt={sp.name}
                      className="img-fluid mb-2"
                      style={{ maxHeight: 56, objectFit: 'contain' }}
                    />
                  )}
                  <div className="fw-bold">{sp.name}</div>
                  {sp.tier && <span className="badge bg-light text-dark border mt-1">{sp.tier}</span>}
                </div>
              </div>
            ))}
          </div>
        );

      case 'venue':
        return (
          <div className="bg-white border rounded-3 p-3">
            <div className="fw-bold mb-1">
              <i className="bi bi-geo-alt-fill me-2" style={{ color: primaryColor }}></i>
              {data.venueName || event.venue}
            </div>
            <div className="small text-muted mb-2">Mode: {event.mode}</div>
            {data.directions && <p className="small text-secondary mb-0">{data.directions}</p>}
          </div>
        );

      case 'faqs':
        return (
          <div className="d-grid gap-2">
            {(data.items || []).map((faq, idx) => (
              <div key={idx} className="border rounded-3 p-3 bg-white">
                <div className="fw-semibold mb-1">{faq.question}</div>
                <div className="small text-secondary">{faq.answer}</div>
              </div>
            ))}
          </div>
        );

      case 'contact':
        return (
          <div className="bg-white border rounded-3 p-3">
            <div className="fw-semibold">Organizer: {data.organizerName || event.organizerDetails || event.organization?.name}</div>
            <div className="text-muted small mt-1">
              <i className="bi bi-envelope me-2"></i>{data.contactInfo || event.contactInfo}
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div style={{ backgroundColor, fontFamily }}>
      {/* Hero Section (3 Templates: Classic Banner, Modern Split, Minimal Editorial) */}
      {template === 'minimal' ? (
        <section className="py-5 border-bottom text-center" style={{ backgroundColor: `${primaryColor}0d` }}>
          <div className="container py-2" style={{ maxWidth: 820 }}>
            <div className="d-flex justify-content-center align-items-center gap-2 mb-3">
              {logoUrl && <img src={logoUrl} alt={event.title} className="eh-avatar-logo border" />}
              <span className="badge rounded-pill text-white px-3 py-2" style={{ backgroundColor: primaryColor }}>
                {event.category}
              </span>
            </div>
            <h1 className="display-5 fw-bold mb-3">{hero.heading || event.title}</h1>
            <p className="lead text-secondary mb-4">{hero.subheading || event.description}</p>
            <div className="d-flex flex-wrap justify-content-center gap-3 text-muted small mb-4">
              <span><i className="bi bi-calendar3 me-1"></i>{event.eventDate}</span>
              <span><i className="bi bi-clock me-1"></i>{event.startTime} - {event.endTime}</span>
              <span><i className="bi bi-geo-alt me-1"></i>{event.venue}</span>
            </div>
            {onRegisterClick && (
              <button
                type="button"
                className="btn btn-lg text-white px-5 fw-semibold rounded-pill"
                style={{ backgroundColor: primaryColor }}
                onClick={onRegisterClick}
              >
                {hero.ctaText || 'Register Now'}
              </button>
            )}
          </div>
        </section>
      ) : template === 'modern' ? (
        <section className="py-5 border-bottom" style={{ background: `linear-gradient(120deg, ${primaryColor}14, ${accentColor}14)` }}>
          <div className="container">
            <div className="row align-items-center g-4">
              <div className="col-lg-7">
                <div className="d-flex align-items-center gap-2 mb-3">
                  {logoUrl && <img src={logoUrl} alt={event.title} className="eh-avatar-logo border" />}
                  <span className="badge text-white px-3 py-2" style={{ backgroundColor: primaryColor }}>
                    {event.category}
                  </span>
                </div>
                <h1 className="display-5 fw-bold mb-3">{hero.heading || event.title}</h1>
                <p className="lead text-secondary mb-3">{hero.subheading || event.description}</p>
                <div className="d-flex flex-wrap gap-2 mb-4">
                  {(hero.highlights || []).filter(Boolean).map((hl, i) => (
                    <span key={i} className="badge bg-white text-dark border px-3 py-2">{hl}</span>
                  ))}
                </div>
                <div className="d-flex flex-wrap gap-3 text-muted small mb-4">
                  <span><i className="bi bi-calendar3 me-1"></i>{event.eventDate}</span>
                  <span><i className="bi bi-clock me-1"></i>{event.startTime} - {event.endTime}</span>
                  <span><i className="bi bi-geo-alt me-1"></i>{event.venue}</span>
                </div>
                {onRegisterClick && (
                  <button
                    type="button"
                    className="btn btn-lg text-white px-4 fw-semibold"
                    style={{ backgroundColor: primaryColor }}
                    onClick={onRegisterClick}
                  >
                    {hero.ctaText || 'Register Now'}
                  </button>
                )}
              </div>
              <div className="col-lg-5">
                {bannerUrl ? (
                  <img src={bannerUrl} alt={event.title} className="img-fluid rounded-4 shadow" />
                ) : (
                  <div
                    className="rounded-4 text-white p-5 text-center shadow"
                    style={{ background: `linear-gradient(135deg, ${primaryColor}, ${accentColor})` }}
                  >
                    <i className="bi bi-calendar-event display-3 mb-2 d-block"></i>
                    <h4 className="fw-bold">{event.title}</h4>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>
      ) : (
        <section
          className="text-white py-5 position-relative"
          style={{
            background: bannerUrl
              ? `linear-gradient(rgba(15, 23, 42, 0.72), rgba(15, 23, 42, 0.78)), url(${bannerUrl}) center/cover`
              : `linear-gradient(135deg, ${primaryColor}, ${accentColor})`
          }}
        >
          <div className="container py-3">
            <div className="d-flex align-items-center gap-3 mb-3">
              {logoUrl && <img src={logoUrl} alt={event.title} className="eh-avatar-logo bg-white p-1" />}
              <span className="badge bg-light text-dark px-3 py-2">{event.category}</span>
              <span className="badge bg-dark bg-opacity-50 px-3 py-2">{event.mode}</span>
            </div>
            <h1 className="display-5 fw-bold mb-3">{hero.heading || event.title}</h1>
            <p className="lead opacity-90 mb-4" style={{ maxWidth: 720 }}>
              {hero.subheading || event.description}
            </p>
            <div className="d-flex flex-wrap gap-2 mb-4">
              {(hero.highlights || []).filter(Boolean).map((hl, i) => (
                <span key={i} className="badge bg-white bg-opacity-25 text-white px-3 py-2">{hl}</span>
              ))}
            </div>
            <div className="d-flex flex-wrap gap-4 small mb-4">
              <span><i className="bi bi-calendar-event me-2"></i>{event.eventDate}</span>
              <span><i className="bi bi-clock me-2"></i>{event.startTime} - {event.endTime}</span>
              <span><i className="bi bi-geo-alt me-2"></i>{event.venue}</span>
            </div>
            {onRegisterClick && (
              <button
                type="button"
                className="btn btn-light btn-lg fw-semibold px-4"
                style={{ color: primaryColor }}
                onClick={onRegisterClick}
              >
                {hero.ctaText || 'Register Now'}
              </button>
            )}
          </div>
        </section>
      )}

      {/* Optional Promotional Video */}
      {event.promoVideoUrl && (
        <section className="container pt-4">
          <div className="border rounded-4 p-3 bg-white">
            <h5 className="fw-bold mb-3">
              <i className="bi bi-play-circle-fill me-2" style={{ color: primaryColor }}></i>
              Event Promo Video
            </h5>
            {embedVideoUrl ? (
              <div className="ratio ratio-16x9 rounded overflow-hidden">
                <iframe src={embedVideoUrl} title="Promotional Video" allowFullScreen />
              </div>
            ) : (
              <a href={event.promoVideoUrl} target="_blank" rel="noreferrer" className="btn btn-outline-primary btn-sm">
                Watch Promotional Video <i className="bi bi-box-arrow-up-right ms-1"></i>
              </a>
            )}
          </div>
        </section>
      )}

      {/* Optional Gallery Images */}
      {Array.isArray(hero.galleryMediaIds) && hero.galleryMediaIds.length > 0 && (
        <section className="container pt-4">
          <div className="row g-3">
            {hero.galleryMediaIds.map((mediaId) => (
              <div key={mediaId} className="col-6 col-md-4">
                <img
                  src={resolveMediaUrl(`/api/media/${mediaId}`)}
                  alt="Event highlight"
                  className="img-fluid rounded-3 border w-100"
                  style={{ height: 170, objectFit: 'cover' }}
                />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Dynamic Sections */}
      <div className="container py-5">
        <div className="d-grid gap-5">
          {sections.map((section) => (
            <section key={section.id}>
              <h3 className="fw-bold mb-3 pb-2 border-bottom" style={{ borderColor: `${primaryColor}33` }}>
                {section.title}
              </h3>
              {renderSectionContent(section)}
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
