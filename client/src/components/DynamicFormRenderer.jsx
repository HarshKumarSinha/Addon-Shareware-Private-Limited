import React from 'react';

export default function DynamicFormRenderer({
  schema,
  values,
  onChange,
  errors = {}
}) {
  const handleCheckboxToggle = (fieldId, option) => {
    const current = Array.isArray(values[fieldId]) ? values[fieldId] : [];
    const exists = current.includes(option);
    const next = exists ? current.filter((v) => v !== option) : [...current, option];
    onChange(fieldId, next);
  };

  return (
    <div className="row g-3">
      {(schema || []).map((field) => {
        const val = values[field.id] ?? (field.type === 'checkbox' ? [] : '');
        const errorMsg = errors[field.id];
        const invalidClass = errorMsg ? 'is-invalid' : '';

        return (
          <div key={field.id} className={field.type === 'long_text' ? 'col-12' : 'col-md-6'}>
            <label className="form-label fw-semibold">
              {field.label} {field.required && <span className="text-danger">*</span>}
            </label>

            {field.type === 'long_text' && (
              <textarea
                className={`form-control ${invalidClass}`}
                rows="3"
                value={val}
                placeholder={field.placeholder || ''}
                onChange={(e) => onChange(field.id, e.target.value)}
              />
            )}

            {['short_text', 'email', 'phone', 'number', 'date'].includes(field.type) && (
              <input
                type={
                  field.type === 'short_text'
                    ? 'text'
                    : field.type === 'phone'
                      ? 'tel'
                      : field.type
                }
                className={`form-control ${invalidClass}`}
                value={val}
                placeholder={field.placeholder || ''}
                onChange={(e) => onChange(field.id, e.target.value)}
              />
            )}

            {field.type === 'dropdown' && (
              <select
                className={`form-select ${invalidClass}`}
                value={val}
                onChange={(e) => onChange(field.id, e.target.value)}
              >
                <option value="">-- Select {field.label} --</option>
                {(field.options || []).map((opt, idx) => (
                  <option key={idx} value={opt}>{opt}</option>
                ))}
              </select>
            )}

            {field.type === 'radio' && (
              <div className={`d-flex flex-wrap gap-3 pt-1 ${errorMsg ? 'border border-danger rounded p-2' : ''}`}>
                {(field.options || []).map((opt, idx) => (
                  <div className="form-check" key={idx}>
                    <input
                      className="form-check-input"
                      type="radio"
                      name={`radio-${field.id}`}
                      id={`${field.id}-${idx}`}
                      checked={val === opt}
                      onChange={() => onChange(field.id, opt)}
                    />
                    <label className="form-check-label" htmlFor={`${field.id}-${idx}`}>
                      {opt}
                    </label>
                  </div>
                ))}
              </div>
            )}

            {field.type === 'checkbox' && (
              <div className={`d-flex flex-wrap gap-3 pt-1 ${errorMsg ? 'border border-danger rounded p-2' : ''}`}>
                {(field.options || []).map((opt, idx) => (
                  <div className="form-check" key={idx}>
                    <input
                      className="form-check-input"
                      type="checkbox"
                      id={`${field.id}-cb-${idx}`}
                      checked={Array.isArray(val) && val.includes(opt)}
                      onChange={() => handleCheckboxToggle(field.id, opt)}
                    />
                    <label className="form-check-label" htmlFor={`${field.id}-cb-${idx}`}>
                      {opt}
                    </label>
                  </div>
                ))}
              </div>
            )}

            {errorMsg && <div className="invalid-feedback d-block">{errorMsg}</div>}
          </div>
        );
      })}
    </div>
  );
}
