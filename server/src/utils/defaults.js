function createDefaultLandingPageConfig(event) {
  return {
    template: 'classic', // 'classic' | 'modern'
    theme: {
      primaryColor: '#0d6efd',
      accentColor: '#6610f2',
      backgroundColor: '#ffffff',
      fontFamily: 'system-ui, -apple-system, sans-serif'
    },
    hero: {
      heading: event.title || 'Welcome to Our Event',
      subheading: event.description || 'Join us for an unforgettable experience.',
      ctaText: 'Register Now',
      highlights: [
        event.mode === 'ONLINE' ? 'Live Online Event' : 'In-Person Experience',
        'Free Registration',
        event.category || 'Community Event'
      ],
      galleryMediaIds: []
    },
    sections: [
      {
        id: 'sec-about',
        type: 'about',
        title: 'About the Event',
        visible: true,
        data: {
          content: event.description || 'Share what attendees will learn, build, and experience.'
        }
      },
      {
        id: 'sec-schedule',
        type: 'schedule',
        title: 'Event Schedule',
        visible: true,
        data: {
          items: [
            { time: event.startTime || '10:00', title: 'Opening & Welcome', description: 'Check-in and keynote introduction.' }
          ]
        }
      },
      {
        id: 'sec-speakers',
        type: 'speakers',
        title: 'Speakers & Guests',
        visible: true,
        data: {
          items: [
            { name: 'Guest Speaker', role: 'Industry Expert', bio: 'Add speaker bio and topic here.', photoMediaId: null }
          ]
        }
      },
      {
        id: 'sec-sponsors',
        type: 'sponsors',
        title: 'Sponsors & Partners',
        visible: false,
        data: {
          items: [
            { name: 'Community Partner', tier: 'Gold', logoMediaId: null }
          ]
        }
      },
      {
        id: 'sec-venue',
        type: 'venue',
        title: 'Venue Details',
        visible: true,
        data: {
          venueName: event.venue || '',
          directions: event.mode === 'ONLINE' ? 'Joining link will be shared with registered attendees.' : 'Reach the venue 15 minutes early for badge pickup.'
        }
      },
      {
        id: 'sec-faqs',
        type: 'faqs',
        title: 'Frequently Asked Questions',
        visible: true,
        data: {
          items: [
            { question: 'Is this event free to attend?', answer: 'Yes! Registration is completely free.' }
          ]
        }
      },
      {
        id: 'sec-contact',
        type: 'contact',
        title: 'Contact Information',
        visible: true,
        data: {
          organizerName: event.organizerDetails || '',
          contactInfo: event.contactInfo || ''
        }
      }
    ]
  };
}

function createDefaultFormSchema() {
  return [
    {
      id: 'full_name',
      label: 'Full Name',
      type: 'short_text',
      required: true,
      locked: true,
      placeholder: 'Enter your full name',
      options: []
    },
    {
      id: 'email',
      label: 'Email Address',
      type: 'email',
      required: true,
      locked: true,
      placeholder: 'you@example.com',
      options: []
    },
    {
      id: 'phone',
      label: 'Phone Number',
      type: 'phone',
      required: true,
      locked: true,
      placeholder: '+91 9876543210',
      options: []
    },
    {
      id: 'affiliation',
      label: 'College / Company',
      type: 'short_text',
      required: false,
      locked: false,
      placeholder: 'Your university or organization',
      options: []
    }
  ];
}

function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '') || 'event';
}

module.exports = {
  createDefaultLandingPageConfig,
  createDefaultFormSchema,
  slugify
};
