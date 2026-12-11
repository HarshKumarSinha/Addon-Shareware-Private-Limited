import React, { useState } from 'react';
import { apiRequest, uploadMediaFile } from '../api/client';
import LandingPageRenderer from './LandingPageRenderer';

const SECTION_TEMPLATES = {
  about: { title: 'About the Event', data: { content: 'Tell visitors what makes this event special.' } },
  schedule: { title: 'Event Schedule', data: { items: [{ time: '10:00 AM', title: 'Opening Session', description: '' }] } },
  speakers: { title: 'Speakers & Guests', data: { items: [{ name: 'Speaker Name', role: 'Title / Company', bio: '', photoMediaId: null }] } },
  sponsors: { title: 'Sponsors & Partners', data: { items: [{ name: 'Sponsor Name', tier: 'Gold', logoMediaId: null }] } },
  venue: { title: 'Venue Details', data: { venueName: '', directions: '' } },
  faqs: { title: 'FAQs', data: { items: [{ question: 'Who can attend?', answer: 'Open to all registered participants.' }] } },
  contact: { title: 'Contact Information', data: { organizerName: '', contactInfo: '' } }
};

export default function LandingPageBuilder({ event, onEventUpdated }) {
  const [config, setConfig] = useState(event.landingPageConfig);
  const [mode, setMode] = useState('edit'); // 'edit' | 'preview'
  const [newSectionType, setNewSectionType] = useState('about');
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [draggedIdx, setDraggedIdx] = useState(null);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  const updateTheme = (key, value) => {
    setConfig((prev) => ({
      ...prev,
      theme: { ...prev.theme, [key]: value }
    }));
  };

  const updateHero = (key, value) => {
    setConfig((prev) => ({
      ...prev,
      hero: { ...prev.hero, [key]: value }
    }));
  };

  const moveSection = (index, direction) => {
    const next = [...config.sections];
    const target = index + direction;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    setConfig((prev) => ({ ...prev, sections: next }));
  };

  const handleSectionDrop = (targetIdx) => {
    if (draggedIdx === null || draggedIdx === targetIdx) {
      setDraggedIdx(null);
      return;
    }
    const next = [...config.sections];
    const [moved] = next.splice(draggedIdx, 1);
    next.splice(targetIdx, 0, moved);
    setConfig((prev) => ({ ...prev, sections: next }));
    setDraggedIdx(null);
  };

  const removeSection = (index) => {
    setConfig((prev) => ({
      ...prev,
      sections: prev.sections.filter((_, i) => i !== index)
    }));
  };

  const addSection = () => {
    const tmpl = SECTION_TEMPLATES[newSectionType];
    if (!tmpl) return;
    const newSec = {
      id: `sec-${Date.now()}`,
      type: newSectionType,
      title: tmpl.title,
      visible: true,
      data: JSON.parse(JSON.stringify(tmpl.data))
    };
    setConfig((prev) => ({ ...prev, sections: [...prev.sections, newSec] }));
  };

  const updateSection = (index, updater) => {
    setConfig((prev) => ({
      ...prev,
      sections: prev.sections.map((sec, i) => (i === index ? updater(sec) : sec))
    }));
  };

  const handleGalleryUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const uploaded = await uploadMediaFile(file);
      const current = config.hero?.galleryMediaIds || [];
      updateHero('galleryMediaIds', [...current, uploaded.id]);
    } catch (err) {
      setFeedback({ type: 'danger', message: err.message });
    } finally {
      setUploading(false);
    }
  };

  const handleItemImageUpload = async (secIdx, itemIdx, fieldName, file) => {
    if (!file) return;
    setUploading(true);
    try {
      const uploaded = await uploadMediaFile(file);
      updateSection(secIdx, (sec) => {
        const items = [...(sec.data.items || [])];
        items[itemIdx] = { ...items[itemIdx], [fieldName]: uploaded.id };
        return { ...sec, data: { ...sec.data, items } };
      });
    } catch (err) {
      setFeedback({ type: 'danger', message: err.message });
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setFeedback({ type: '', message: '' });
    try {
      await apiRequest(`/api/events/${event.id}/landing-page`, {
        method: 'PUT',
        body: { landingPageConfig: config }
      });
      onEventUpdated({ ...event, landingPageConfig: config });
      setFeedback({ type: 'success', message: 'Landing page saved! Visitors will see your latest design.' });
    } catch (err) {
      setFeedback({ type: 'danger', message: err.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div>
          <h5 className="fw-bold mb-0">No-Code Landing Page Builder</h5>
          <small className="text-muted">Customize layout, colors, sections, and preview before publishing.</small>
        </div>
        <div className="d-flex gap-2">
          <div className="btn-group">
            <button
              type="button"
              className={`btn btn-sm ${mode === 'edit' ? 'btn-dark' : 'btn-outline-dark'}`}
              onClick={() => setMode('edit')}
            >
              <i className="bi bi-pencil-square me-1"></i>Editor
            </button>
            <button
              type="button"
              className={`btn btn-sm ${mode === 'preview' ? 'btn-dark' : 'btn-outline-dark'}`}
              onClick={() => setMode('preview')}
            >
              <i className="bi bi-eye me-1"></i>Live Preview
            </button>
          </div>
          <button type="button" className="btn btn-primary btn-sm px-3 fw-semibold" onClick={handleSave} disabled={saving || uploading}>
            {saving ? 'Saving...' : 'Save Landing Page'}
          </button>
        </div>
      </div>

      {feedback.message && (
        <div className={`alert alert-${feedback.type} py-2`}>{feedback.message}</div>
      )}

      {mode === 'preview' ? (
        <div className="eh-preview-frame">
          <LandingPageRenderer event={event} config={config} />
        </div>
      ) : (
        <div className="row g-4">
          {/* Left: Appearance & Hero */}
          <div className="col-lg-5">
            <div className="border rounded-3 p-3 bg-light mb-3">
              <h6 className="fw-bold mb-3">1. Template &amp; Appearance</h6>
              <div className="row g-2">
                <div className="col-12">
                  <label className="form-label small fw-semibold">Layout Template</label>
                  <select
                    className="form-select form-select-sm"
                    value={config.template || 'classic'}
                    onChange={(e) => setConfig((p) => ({ ...p, template: e.target.value }))}
                  >
                    <option value="classic">Classic Banner Hero</option>
                    <option value="modern">Modern Split Hero</option>
                    <option value="minimal">Minimal Editorial Hero</option>
                  </select>
                </div>
                <div className="col-4">
                  <label className="form-label small fw-semibold">Primary</label>
                  <input
                    type="color"
                    className="form-control form-control-color w-100"
                    value={config.theme?.primaryColor || '#0d6efd'}
                    onChange={(e) => updateTheme('primaryColor', e.target.value)}
                  />
                </div>
                <div className="col-4">
                  <label className="form-label small fw-semibold">Accent</label>
                  <input
                    type="color"
                    className="form-control form-control-color w-100"
                    value={config.theme?.accentColor || '#6610f2'}
                    onChange={(e) => updateTheme('accentColor', e.target.value)}
                  />
                </div>
                <div className="col-4">
                  <label className="form-label small fw-semibold">Background</label>
                  <input
                    type="color"
                    className="form-control form-control-color w-100"
                    value={config.theme?.backgroundColor || '#ffffff'}
                    onChange={(e) => updateTheme('backgroundColor', e.target.value)}
                  />
                </div>
                <div className="col-12">
                  <label className="form-label small fw-semibold">Font Family</label>
                  <select
                    className="form-select form-select-sm"
                    value={config.theme?.fontFamily || 'system-ui, sans-serif'}
                    onChange={(e) => updateTheme('fontFamily', e.target.value)}
                  >
                    <option value="system-ui, -apple-system, sans-serif">Clean Sans-Serif (Default)</option>
                    <option value="Georgia, serif">Editorial Serif</option>
                    <option value="'Courier New', monospace">Tech Monospace</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="border rounded-3 p-3 bg-light">
              <h6 className="fw-bold mb-3">2. Hero &amp; Highlights</h6>
              <div className="mb-2">
                <label className="form-label small fw-semibold">Page Heading</label>
                <input
                  type="text"
                  className="form-control form-control-sm"
                  value={config.hero?.heading || ''}
                  onChange={(e) => updateHero('heading', e.target.value)}
                />
              </div>
              <div className="mb-2">
                <label className="form-label small fw-semibold">Subheading / Summary</label>
                <textarea
                  className="form-control form-control-sm"
                  rows="2"
                  value={config.hero?.subheading || ''}
                  onChange={(e) => updateHero('subheading', e.target.value)}
                />
              </div>
              <div className="mb-2">
                <label className="form-label small fw-semibold">Highlights (comma-separated)</label>
                <input
                  type="text"
                  className="form-control form-control-sm"
                  value={(config.hero?.highlights || []).join(', ')}
                  onChange={(e) => updateHero('highlights', e.target.value.split(',').map((s) => s.trim()))}
                />
              </div>
              <div className="mb-2">
                <label className="form-label small fw-semibold">CTA Button Label</label>
                <input
                  type="text"
                  className="form-control form-control-sm"
                  value={config.hero?.ctaText || 'Register Now'}
                  onChange={(e) => updateHero('ctaText', e.target.value)}
                />
              </div>
              <div>
                <label className="form-label small fw-semibold">Add Gallery Image (stored in MySQL)</label>
                <input type="file" className="form-control form-control-sm" accept="image/*" onChange={handleGalleryUpload} />
                {(config.hero?.galleryMediaIds || []).length > 0 && (
                  <div className="d-flex flex-wrap gap-2 mt-2">
                    {config.hero.galleryMediaIds.map((id) => (
                      <button
                        key={id}
                        type="button"
                        className="btn btn-outline-danger btn-sm py-0 px-2"
                        onClick={() => updateHero('galleryMediaIds', config.hero.galleryMediaIds.filter((x) => x !== id))}
                      >
                        Img #{id} ×
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right: Sections Manager */}
          <div className="col-lg-7">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
              <div>
                <h6 className="fw-bold mb-0">3. Page Sections</h6>
                <small className="text-muted">Drag cards or use arrows to reorder</small>
              </div>
              <div className="input-group input-group-sm" style={{ maxWidth: 300 }}>
                <select
                  className="form-select"
                  value={newSectionType}
                  onChange={(e) => setNewSectionType(e.target.value)}
                >
                  <option value="about">About the Event</option>
                  <option value="schedule">Event Schedule</option>
                  <option value="speakers">Speakers / Guests</option>
                  <option value="sponsors">Sponsors</option>
                  <option value="venue">Venue Details</option>
                  <option value="faqs">FAQs</option>
                  <option value="contact">Contact Information</option>
                </select>
                <button type="button" className="btn btn-outline-primary" onClick={addSection}>
                  + Add Section
                </button>
              </div>
            </div>

            <div className="d-grid gap-3">
              {config.sections.map((sec, idx) => (
                <div
                  key={sec.id}
                  draggable
                  onDragStart={() => setDraggedIdx(idx)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => handleSectionDrop(idx)}
                  onDragEnd={() => setDraggedIdx(null)}
                  className={`border rounded-3 p-3 ${sec.visible === false ? 'bg-light opacity-75' : 'bg-white'} ${draggedIdx === idx ? 'border-primary border-2' : ''}`}
                >
                  <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
                    <div className="d-flex align-items-center gap-2">
                      <span className="text-muted" style={{ cursor: 'grab' }} title="Drag to reorder">
                        <i className="bi bi-grip-vertical"></i>
                      </span>
                      <span className="badge bg-secondary text-uppercase">{sec.type}</span>
                      <input
                        type="text"
                        className="form-control form-control-sm fw-bold"
                        style={{ width: 210 }}
                        value={sec.title}
                        onChange={(e) => updateSection(idx, (s) => ({ ...s, title: e.target.value }))}
                      />
                    </div>
                    <div className="d-flex align-items-center gap-1">
                      <button
                        type="button"
                        className="btn btn-outline-secondary btn-sm"
                        title="Move up"
                        disabled={idx === 0}
                        onClick={() => moveSection(idx, -1)}
                      >
                        <i className="bi bi-arrow-up"></i>
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline-secondary btn-sm"
                        title="Move down"
                        disabled={idx === config.sections.length - 1}
                        onClick={() => moveSection(idx, 1)}
                      >
                        <i className="bi bi-arrow-down"></i>
                      </button>
                      <button
                        type="button"
                        className={`btn btn-sm ${sec.visible !== false ? 'btn-outline-success' : 'btn-outline-secondary'}`}
                        onClick={() => updateSection(idx, (s) => ({ ...s, visible: s.visible === false }))}
                      >
                        {sec.visible !== false ? 'Visible' : 'Hidden'}
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline-danger btn-sm"
                        onClick={() => removeSection(idx)}
                      >
                        <i className="bi bi-trash"></i>
                      </button>
                    </div>
                  </div>

                  {/* Section-specific inline editor */}
                  {sec.type === 'about' && (
                    <textarea
                      className="form-control form-control-sm"
                      rows="3"
                      value={sec.data?.content || ''}
                      onChange={(e) => updateSection(idx, (s) => ({ ...s, data: { ...s.data, content: e.target.value } }))}
                    />
                  )}

                  {sec.type === 'venue' && (
                    <div className="row g-2">
                      <div className="col-md-5">
                        <input
                          type="text"
                          className="form-control form-control-sm"
                          placeholder="Venue name"
                          value={sec.data?.venueName || ''}
                          onChange={(e) => updateSection(idx, (s) => ({ ...s, data: { ...s.data, venueName: e.target.value } }))}
                        />
                      </div>
                      <div className="col-md-7">
                        <input
                          type="text"
                          className="form-control form-control-sm"
                          placeholder="Directions / joining instructions"
                          value={sec.data?.directions || ''}
                          onChange={(e) => updateSection(idx, (s) => ({ ...s, data: { ...s.data, directions: e.target.value } }))}
                        />
                      </div>
                    </div>
                  )}

                  {sec.type === 'contact' && (
                    <div className="row g-2">
                      <div className="col-md-6">
                        <input
                          type="text"
                          className="form-control form-control-sm"
                          placeholder="Organizer name"
                          value={sec.data?.organizerName || ''}
                          onChange={(e) => updateSection(idx, (s) => ({ ...s, data: { ...s.data, organizerName: e.target.value } }))}
                        />
                      </div>
                      <div className="col-md-6">
                        <input
                          type="text"
                          className="form-control form-control-sm"
                          placeholder="Email / phone"
                          value={sec.data?.contactInfo || ''}
                          onChange={(e) => updateSection(idx, (s) => ({ ...s, data: { ...s.data, contactInfo: e.target.value } }))}
                        />
                      </div>
                    </div>
                  )}

                  {['schedule', 'speakers', 'sponsors', 'faqs'].includes(sec.type) && (
                    <div className="d-grid gap-2">
                      {(sec.data?.items || []).map((item, itemIdx) => (
                        <div key={itemIdx} className="border rounded p-2 bg-light">
                          {sec.type === 'schedule' && (
                            <div className="row g-2 align-items-center">
                              <div className="col-3">
                                <input
                                  type="text"
                                  className="form-control form-control-sm"
                                  placeholder="Time"
                                  value={item.time || ''}
                                  onChange={(e) => updateSection(idx, (s) => {
                                    const items = [...s.data.items];
                                    items[itemIdx] = { ...items[itemIdx], time: e.target.value };
                                    return { ...s, data: { ...s.data, items } };
                                  })}
                                />
                              </div>
                              <div className="col-4">
                                <input
                                  type="text"
                                  className="form-control form-control-sm"
                                  placeholder="Session title"
                                  value={item.title || ''}
                                  onChange={(e) => updateSection(idx, (s) => {
                                    const items = [...s.data.items];
                                    items[itemIdx] = { ...items[itemIdx], title: e.target.value };
                                    return { ...s, data: { ...s.data, items } };
                                  })}
                                />
                              </div>
                              <div className="col-4">
                                <input
                                  type="text"
                                  className="form-control form-control-sm"
                                  placeholder="Details"
                                  value={item.description || ''}
                                  onChange={(e) => updateSection(idx, (s) => {
                                    const items = [...s.data.items];
                                    items[itemIdx] = { ...items[itemIdx], description: e.target.value };
                                    return { ...s, data: { ...s.data, items } };
                                  })}
                                />
                              </div>
                              <div className="col-1 text-end">
                                <button
                                  type="button"
                                  className="btn btn-sm btn-outline-danger py-0 px-1"
                                  onClick={() => updateSection(idx, (s) => ({
                                    ...s,
                                    data: { ...s.data, items: s.data.items.filter((_, k) => k !== itemIdx) }
                                  }))}
                                >×</button>
                              </div>
                            </div>
                          )}

                          {sec.type === 'speakers' && (
                            <div className="row g-2 align-items-center">
                              <div className="col-md-3">
                                <input
                                  type="text"
                                  className="form-control form-control-sm"
                                  placeholder="Name"
                                  value={item.name || ''}
                                  onChange={(e) => updateSection(idx, (s) => {
                                    const items = [...s.data.items];
                                    items[itemIdx] = { ...items[itemIdx], name: e.target.value };
                                    return { ...s, data: { ...s.data, items } };
                                  })}
                                />
                              </div>
                              <div className="col-md-3">
                                <input
                                  type="text"
                                  className="form-control form-control-sm"
                                  placeholder="Role"
                                  value={item.role || ''}
                                  onChange={(e) => updateSection(idx, (s) => {
                                    const items = [...s.data.items];
                                    items[itemIdx] = { ...items[itemIdx], role: e.target.value };
                                    return { ...s, data: { ...s.data, items } };
                                  })}
                                />
                              </div>
                              <div className="col-md-3">
                                <input
                                  type="text"
                                  className="form-control form-control-sm"
                                  placeholder="Short bio"
                                  value={item.bio || ''}
                                  onChange={(e) => updateSection(idx, (s) => {
                                    const items = [...s.data.items];
                                    items[itemIdx] = { ...items[itemIdx], bio: e.target.value };
                                    return { ...s, data: { ...s.data, items } };
                                  })}
                                />
                              </div>
                              <div className="col-md-2">
                                <input
                                  type="file"
                                  className="form-control form-control-sm"
                                  accept="image/*"
                                  onChange={(e) => handleItemImageUpload(idx, itemIdx, 'photoMediaId', e.target.files?.[0])}
                                />
                              </div>
                              <div className="col-md-1 text-end">
                                <button
                                  type="button"
                                  className="btn btn-sm btn-outline-danger py-0 px-1"
                                  onClick={() => updateSection(idx, (s) => ({
                                    ...s,
                                    data: { ...s.data, items: s.data.items.filter((_, k) => k !== itemIdx) }
                                  }))}
                                >×</button>
                              </div>
                            </div>
                          )}

                          {sec.type === 'sponsors' && (
                            <div className="row g-2 align-items-center">
                              <div className="col-md-4">
                                <input
                                  type="text"
                                  className="form-control form-control-sm"
                                  placeholder="Sponsor name"
                                  value={item.name || ''}
                                  onChange={(e) => updateSection(idx, (s) => {
                                    const items = [...s.data.items];
                                    items[itemIdx] = { ...items[itemIdx], name: e.target.value };
                                    return { ...s, data: { ...s.data, items } };
                                  })}
                                />
                              </div>
                              <div className="col-md-4">
                                <input
                                  type="text"
                                  className="form-control form-control-sm"
                                  placeholder="Tier (e.g., Gold)"
                                  value={item.tier || ''}
                                  onChange={(e) => updateSection(idx, (s) => {
                                    const items = [...s.data.items];
                                    items[itemIdx] = { ...items[itemIdx], tier: e.target.value };
                                    return { ...s, data: { ...s.data, items } };
                                  })}
                                />
                              </div>
                              <div className="col-md-3">
                                <input
                                  type="file"
                                  className="form-control form-control-sm"
                                  accept="image/*"
                                  onChange={(e) => handleItemImageUpload(idx, itemIdx, 'logoMediaId', e.target.files?.[0])}
                                />
                              </div>
                              <div className="col-md-1 text-end">
                                <button
                                  type="button"
                                  className="btn btn-sm btn-outline-danger py-0 px-1"
                                  onClick={() => updateSection(idx, (s) => ({
                                    ...s,
                                    data: { ...s.data, items: s.data.items.filter((_, k) => k !== itemIdx) }
                                  }))}
                                >×</button>
                              </div>
                            </div>
                          )}

                          {sec.type === 'faqs' && (
                            <div className="row g-2 align-items-center">
                              <div className="col-md-5">
                                <input
                                  type="text"
                                  className="form-control form-control-sm"
                                  placeholder="Question"
                                  value={item.question || ''}
                                  onChange={(e) => updateSection(idx, (s) => {
                                    const items = [...s.data.items];
                                    items[itemIdx] = { ...items[itemIdx], question: e.target.value };
                                    return { ...s, data: { ...s.data, items } };
                                  })}
                                />
                              </div>
                              <div className="col-md-6">
                                <input
                                  type="text"
                                  className="form-control form-control-sm"
                                  placeholder="Answer"
                                  value={item.answer || ''}
                                  onChange={(e) => updateSection(idx, (s) => {
                                    const items = [...s.data.items];
                                    items[itemIdx] = { ...items[itemIdx], answer: e.target.value };
                                    return { ...s, data: { ...s.data, items } };
                                  })}
                                />
                              </div>
                              <div className="col-md-1 text-end">
                                <button
                                  type="button"
                                  className="btn btn-sm btn-outline-danger py-0 px-1"
                                  onClick={() => updateSection(idx, (s) => ({
                                    ...s,
                                    data: { ...s.data, items: s.data.items.filter((_, k) => k !== itemIdx) }
                                  }))}
                                >×</button>
                              </div>
                            </div>
                          )}
                        </div>
                      ))}

                      <button
                        type="button"
                        className="btn btn-outline-primary btn-sm justify-self-start"
                        onClick={() => updateSection(idx, (s) => {
                          const emptyItem =
                            sec.type === 'schedule'
                              ? { time: '', title: '', description: '' }
                              : sec.type === 'speakers'
                                ? { name: '', role: '', bio: '', photoMediaId: null }
                                : sec.type === 'sponsors'
                                  ? { name: '', tier: '', logoMediaId: null }
                                  : { question: '', answer: '' };
                          return { ...s, data: { ...s.data, items: [...(s.data.items || []), emptyItem] } };
                        })}
                      >
                        + Add Item
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
