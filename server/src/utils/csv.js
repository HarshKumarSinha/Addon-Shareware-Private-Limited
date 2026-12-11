function escapeCsvCell(value) {
  let normalized = '';
  if (Array.isArray(value)) {
    normalized = value.join('; ');
  } else if (value && typeof value === 'object' && value.url) {
    normalized = value.originalName ? `${value.originalName} (${value.url})` : value.url;
  } else if (value !== null && value !== undefined) {
    normalized = String(value);
  }

  if (/[",\n\r]/.test(normalized)) {
    return `"${normalized.replace(/"/g, '""')}"`;
  }
  return normalized;
}

module.exports = {
  escapeCsvCell
};
