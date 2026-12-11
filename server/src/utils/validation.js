const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^[+\d\s()-]{7,20}$/;

const VALID_FIELD_TYPES = new Set([
  'short_text',
  'long_text',
  'email',
  'phone',
  'number',
  'dropdown',
  'radio',
  'checkbox',
  'date',
  'file'
]);

function isValidEmail(val) {
  return typeof val === 'string' && EMAIL_REGEX.test(val.trim());
}

function isValidPhone(val) {
  return typeof val === 'string' && PHONE_REGEX.test(val.trim());
}

function validateFormSchema(schema) {
  if (!Array.isArray(schema) || schema.length === 0) {
    return 'Form schema must be a non-empty array.';
  }

  const seenIds = new Set();
  for (const field of schema) {
    if (!field.id || !field.label || !VALID_FIELD_TYPES.has(field.type)) {
      return `Invalid field configuration for "${field.label || field.id || 'unknown'}".`;
    }
    if (seenIds.has(field.id)) {
      return `Duplicate field id "${field.id}".`;
    }
    seenIds.add(field.id);

    if (['dropdown', 'radio', 'checkbox'].includes(field.type)) {
      if (!Array.isArray(field.options) || field.options.filter((o) => String(o).trim()).length === 0) {
        return `Field "${field.label}" requires at least one option.`;
      }
    }
  }
  return null;
}

/**
 * Validates submitted participant answers against the event's dynamic form_schema.
 */
function validateDynamicResponses(formSchema, rawResponses) {
  const errors = {};
  const cleaned = {};
  const responses = rawResponses && typeof rawResponses === 'object' ? rawResponses : {};

  for (const field of formSchema) {
    const val = responses[field.id];
    const isEmpty =
      val === undefined ||
      val === null ||
      (typeof val === 'string' && val.trim() === '') ||
      (Array.isArray(val) && val.length === 0);

    if (field.required && isEmpty) {
      errors[field.id] = `${field.label} is required.`;
      continue;
    }

    if (isEmpty) {
      cleaned[field.id] = field.type === 'checkbox' ? [] : '';
      continue;
    }

    switch (field.type) {
      case 'email':
        if (!isValidEmail(String(val))) {
          errors[field.id] = `${field.label} must be a valid email address.`;
        } else {
          cleaned[field.id] = String(val).trim();
        }
        break;

      case 'phone':
        if (!isValidPhone(String(val))) {
          errors[field.id] = `${field.label} must be a valid phone number.`;
        } else {
          cleaned[field.id] = String(val).trim();
        }
        break;

      case 'number': {
        const num = Number(val);
        if (Number.isNaN(num)) {
          errors[field.id] = `${field.label} must be a valid number.`;
        } else if (field.min !== undefined && field.min !== '' && num < Number(field.min)) {
          errors[field.id] = `${field.label} must be at least ${field.min}.`;
        } else if (field.max !== undefined && field.max !== '' && num > Number(field.max)) {
          errors[field.id] = `${field.label} must be at most ${field.max}.`;
        } else {
          cleaned[field.id] = num;
        }
        break;
      }

      case 'file': {
        if (typeof val === 'string' && val.startsWith('/api/media/')) {
          cleaned[field.id] = val;
        } else if (val && typeof val === 'object' && typeof val.url === 'string' && val.url.startsWith('/api/media/')) {
          cleaned[field.id] = { url: val.url, originalName: val.originalName || 'Uploaded File' };
        } else {
          errors[field.id] = `${field.label} must be a valid uploaded file.`;
        }
        break;
      }

      case 'dropdown':
      case 'radio': {
        const strVal = String(val).trim();
        if (!field.options.includes(strVal)) {
          errors[field.id] = `Invalid option selected for ${field.label}.`;
        } else {
          cleaned[field.id] = strVal;
        }
        break;
      }

      case 'checkbox': {
        const arr = Array.isArray(val) ? val : [val];
        const invalid = arr.some((item) => !field.options.includes(String(item)));
        if (invalid) {
          errors[field.id] = `Invalid checkbox option in ${field.label}.`;
        } else {
          cleaned[field.id] = arr.map(String);
        }
        break;
      }

      case 'date': {
        const strDate = String(val).trim();
        if (Number.isNaN(Date.parse(strDate))) {
          errors[field.id] = `${field.label} must be a valid date.`;
        } else {
          cleaned[field.id] = strDate;
        }
        break;
      }

      default: {
        const textVal = String(val).trim();
        if (field.minLength !== undefined && field.minLength !== '' && textVal.length < Number(field.minLength)) {
          errors[field.id] = `${field.label} must be at least ${field.minLength} characters.`;
        } else if (field.maxLength !== undefined && field.maxLength !== '' && textVal.length > Number(field.maxLength)) {
          errors[field.id] = `${field.label} must be at most ${field.maxLength} characters.`;
        } else {
          cleaned[field.id] = textVal;
        }
      }
    }
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    cleaned
  };
}

module.exports = {
  isValidEmail,
  isValidPhone,
  validateFormSchema,
  validateDynamicResponses
};
