const test = require('node:test');
const assert = require('node:assert/strict');
const {
  isValidEmail,
  isValidPhone,
  validateFormSchema,
  validateDynamicResponses
} = require('../src/utils/validation');
const { escapeCsvCell } = require('../src/utils/csv');
const { slugify } = require('../src/utils/defaults');

test('isValidEmail and isValidPhone validate standard formats', () => {
  assert.equal(isValidEmail('alice@example.com'), true);
  assert.equal(isValidEmail('bad-email'), false);
  assert.equal(isValidPhone('+91 9876543210'), true);
  assert.equal(isValidPhone('123'), false);
});

test('validateFormSchema rejects empty options on dropdown/radio/checkbox and accepts file type', () => {
  const invalidErr = validateFormSchema([
    { id: 'track', label: 'Track', type: 'dropdown', options: [] }
  ]);
  assert.ok(invalidErr);

  const validErr = validateFormSchema([
    { id: 'full_name', label: 'Full Name', type: 'short_text', required: true },
    { id: 'resume', label: 'Resume', type: 'file', required: false }
  ]);
  assert.equal(validErr, null);
});

test('validateDynamicResponses enforces required fields, custom rules, and file values', () => {
  const schema = [
    { id: 'full_name', label: 'Full Name', type: 'short_text', required: true, minLength: '3', maxLength: '30' },
    { id: 'email', label: 'Email', type: 'email', required: true },
    { id: 'age', label: 'Age', type: 'number', required: true, min: '18', max: '60' },
    { id: 'track', label: 'Track', type: 'dropdown', required: true, options: ['Web', 'AI'] },
    { id: 'id_card', label: 'ID Card', type: 'file', required: false }
  ];

  const bad = validateDynamicResponses(schema, {
    full_name: 'Jo',
    email: 'invalid',
    age: 15,
    track: 'Unknown',
    id_card: 'javascript:alert(1)'
  });
  assert.equal(bad.isValid, false);
  assert.ok(bad.errors.full_name);
  assert.ok(bad.errors.email);
  assert.ok(bad.errors.age);
  assert.ok(bad.errors.track);
  assert.ok(bad.errors.id_card);

  const good = validateDynamicResponses(schema, {
    full_name: 'Alice Johnson',
    email: 'alice@example.com',
    age: '22',
    track: 'AI',
    id_card: { url: '/api/media/12', originalName: 'id.png' }
  });
  assert.equal(good.isValid, true);
  assert.equal(good.cleaned.age, 22);
  assert.deepEqual(good.cleaned.id_card, { url: '/api/media/12', originalName: 'id.png' });
});

test('escapeCsvCell handles commas, quotes, arrays, and uploaded file objects', () => {
  assert.equal(escapeCsvCell('Hello, "World"'), '"Hello, ""World"""');
  assert.equal(escapeCsvCell(['Keynote', 'Workshop']), 'Keynote; Workshop');
  assert.equal(
    escapeCsvCell({ url: '/api/media/5', originalName: 'resume.pdf' }),
    'resume.pdf (/api/media/5)'
  );
});

test('slugify generates clean URL slugs', () => {
  assert.equal(slugify('  TechFest 2027: AI & Cloud! '), 'techfest-2027-ai-cloud');
});
