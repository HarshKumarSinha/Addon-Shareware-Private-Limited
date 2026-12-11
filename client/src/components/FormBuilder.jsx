import React, { useState } from 'react';
import { apiRequest } from '../api/client';
import DynamicFormRenderer from './DynamicFormRenderer';

const FIELD_TYPES = [
  { value: 'short_text', label: 'Short Text' },
  { value: 'long_text', label: 'Long Text' },
  { value: 'email', label: 'Email' },
  { value: 'phone', label: 'Phone' },
  { value: 'number', label: 'Number' },
  { value: 'dropdown', label: 'Dropdown' },
  { value: 'radio', label: 'Radio Buttons' },
  { value: 'checkbox', label: 'Checkboxes' },
  { value: 'date', label: 'Date' },
  { value: 'file', label: 'File Upload (PDF/Image)' }
];

export default function FormBuilder({ event, onEventUpdated }) {
  const [fields, setFields] = useState(event.formSchema || []);
  const [previewMode, setPreviewMode] = useState(false);
  const [previewValues, setPreviewValues] = useState({});
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', message: '' });

  const addField = () => {
    const newField = {
      id: `field_${Date.now()}`,
      label: 'New Question',
      type: 'short_text',
      required: false,
      locked: false,
      placeholder: '',
      options: ['Option 1', 'Option 2']
    };
    setFields((prev) => [...prev, newField]);
  };

  const updateField = (index, patch) => {
    setFields((prev) =>
      prev.map((f, i) => (i === index ? { ...f, ...patch } : f))
    );
  };

  const moveField = (index, dir) => {
    const target = index + dir;
    if (target < 0 || target >= fields.length) return;
    const next = [...fields];
    [next[index], next[target]] = [next[target], next[index]];
    setFields(next);
  };

  const removeField = (index) => {
    setFields((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSave = async () => {
    setSaving(true);
    setFeedback({ type: '', message: '' });
    try {
      const cleanedFields = fields.map((f) => ({
        ...f,
        options: ['dropdown', 'radio', 'checkbox'].includes(f.type)
          ? (f.options || []).map((o) => o.trim()).filter(Boolean)
          : []
      }));
      await apiRequest(`/api/events/${event.id}/form-schema`, {
        method: 'PUT',
        body: { formSchema: cleanedFields }
      });
      setFields(cleanedFields);
      onEventUpdated({ ...event, formSchema: cleanedFields });
      setFeedback({ type: 'success', message: 'Dynamic registration form saved!' });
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
          <h5 className="fw-bold mb-0">Dynamic Registration Form Builder</h5>
          <small className="text-muted">
            Configure participant fields. Core fields (Name, Email, Phone) are kept for ticket delivery &amp; search.
          </small>
        </div>
        <div className="d-flex gap-2">
          <button
            type="button"
            className={`btn btn-sm ${previewMode ? 'btn-dark' : 'btn-outline-dark'}`}
            onClick={() => setPreviewMode((p) => !p)}
          >
            <i className="bi bi-eye me-1"></i>{previewMode ? 'Back to Editor' : 'Preview Form'}
          </button>
          {!previewMode && (
            <button type="button" className="btn btn-outline-primary btn-sm" onClick={addField}>
              + Add Field
            </button>
          )}
          <button type="button" className="btn btn-primary btn-sm px-3 fw-semibold" onClick={handleSave} disabled={saving}>
            {saving ? 'Saving...' : 'Save Form'}
          </button>
        </div>
      </div>

      {feedback.message && (
        <div className={`alert alert-${feedback.type} py-2`}>{feedback.message}</div>
      )}

      {previewMode ? (
        <div className="border rounded-3 p-4 bg-light">
          <h6 className="fw-bold mb-3">Public Form Preview</h6>
          <DynamicFormRenderer
            schema={fields}
            values={previewValues}
            onChange={(id, val) => setPreviewValues((p) => ({ ...p, [id]: val }))}
          />
        </div>
      ) : (
        <div className="d-grid gap-3">
          {fields.map((field, idx) => {
            const hasOptions = ['dropdown', 'radio', 'checkbox'].includes(field.type);
            return (
              <div key={field.id} className="border rounded-3 p-3 bg-white">
                <div className="row g-2 align-items-end">
                  <div className="col-md-4">
                    <label className="form-label small fw-semibold">Field Label</label>
                    <input
                      type="text"
                      className="form-control form-control-sm"
                      value={field.label}
                      onChange={(e) => updateField(idx, { label: e.target.value })}
                    />
                  </div>
                  <div className="col-md-3">
                    <label className="form-label small fw-semibold">Field Type</label>
                    <select
                      className="form-select form-select-sm"
                      value={field.type}
                      disabled={field.locked}
                      onChange={(e) => updateField(idx, {
                        type: e.target.value,
                        options: field.options?.length ? field.options : ['Option 1', 'Option 2']
                      })}
                    >
                      {FIELD_TYPES.map((t) => (
                        <option key={t.value} value={t.value}>{t.label}</option>
                      ))}
                    </select>
                  </div>
                  <div className="col-md-3">
                    <label className="form-label small fw-semibold">Placeholder</label>
                    <input
                      type="text"
                      className="form-control form-control-sm"
                      value={field.placeholder || ''}
                      onChange={(e) => updateField(idx, { placeholder: e.target.value })}
                    />
                  </div>
                  <div className="col-md-2 d-flex justify-content-end align-items-center gap-1">
                    <div className="form-check me-2">
                      <input
                        className="form-check-input"
                        type="checkbox"
                        id={`req-${field.id}`}
                        checked={!!field.required}
                        disabled={field.locked}
                        onChange={(e) => updateField(idx, { required: e.target.checked })}
                      />
                      <label className="form-check-label small" htmlFor={`req-${field.id}`}>
                        Required
                      </label>
                    </div>
                    <button
                      type="button"
                      className="btn btn-outline-secondary btn-sm py-0 px-1"
                      disabled={idx === 0}
                      onClick={() => moveField(idx, -1)}
                    >
                      <i className="bi bi-arrow-up"></i>
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline-secondary btn-sm py-0 px-1"
                      disabled={idx === fields.length - 1}
                      onClick={() => moveField(idx, 1)}
                    >
                      <i className="bi bi-arrow-down"></i>
                    </button>
                    {!field.locked && (
                      <button
                        type="button"
                        className="btn btn-outline-danger btn-sm py-0 px-1"
                        onClick={() => removeField(idx)}
                      >
                        <i className="bi bi-trash"></i>
                      </button>
                    )}
                  </div>
                </div>

                {hasOptions && (
                  <div className="mt-2 pt-2 border-top">
                    <label className="form-label small fw-semibold mb-1">
                      Options (comma-separated)
                    </label>
                    <input
                      type="text"
                      className="form-control form-control-sm"
                      value={(field.options || []).join(', ')}
                      onChange={(e) => updateField(idx, {
                        options: e.target.value.split(',').map((s) => s.trimStart())
                      })}
                      placeholder="e.g., 1st Year, 2nd Year, 3rd Year, 4th Year"
                    />
                  </div>
                )}

                {['short_text', 'long_text'].includes(field.type) && !field.locked && (
                  <div className="row g-2 mt-2 pt-2 border-top">
                    <div className="col-md-3">
                      <label className="form-label small text-muted mb-1">Min Length (optional)</label>
                      <input
                        type="number"
                        min="0"
                        className="form-control form-control-sm"
                        value={field.minLength ?? ''}
                        onChange={(e) => updateField(idx, { minLength: e.target.value })}
                      />
                    </div>
                    <div className="col-md-3">
                      <label className="form-label small text-muted mb-1">Max Length (optional)</label>
                      <input
                        type="number"
                        min="1"
                        className="form-control form-control-sm"
                        value={field.maxLength ?? ''}
                        onChange={(e) => updateField(idx, { maxLength: e.target.value })}
                      />
                    </div>
                  </div>
                )}

                {field.type === 'number' && (
                  <div className="row g-2 mt-2 pt-2 border-top">
                    <div className="col-md-3">
                      <label className="form-label small text-muted mb-1">Min Value (optional)</label>
                      <input
                        type="number"
                        className="form-control form-control-sm"
                        value={field.min ?? ''}
                        onChange={(e) => updateField(idx, { min: e.target.value })}
                      />
                    </div>
                    <div className="col-md-3">
                      <label className="form-label small text-muted mb-1">Max Value (optional)</label>
                      <input
                        type="number"
                        className="form-control form-control-sm"
                        value={field.max ?? ''}
                        onChange={(e) => updateField(idx, { max: e.target.value })}
                      />
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
