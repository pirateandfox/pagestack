// The upgrades page's copy (/edit/upgrades). Refreshed with each release; nothing is fetched.
export const offer = {
  kicker: 'Upgrades',
  headline: 'Your whole marketing stack. One login.',
  intro: 'Your website brings people in. Stack is what happens next: the CRM and marketing tools small businesses use to follow up, book, sell and keep in touch, all in one place.',
  features: [
    { title: 'CRM', text: 'Every lead, deal and conversation on one record, with pipelines to move them along.' },
    { title: 'Email & text', text: 'Campaigns and follow-up sequences people actually open.' },
    { title: 'Automations', text: 'Text new leads, assign tasks and move deals without lifting a finger.' },
    { title: 'Booking', text: 'Calendars with reminders by email and text. No back-and-forth.' },
    { title: 'Payments', text: 'Estimates, e-signed contracts and invoices.' },
    { title: 'Members & courses', text: 'Membership areas, courses and funnels when you outgrow pages.' },
  ],
  price: {
    headline: '$97 a month, everything included',
    text: 'One flat plan with unlimited users and contacts. Sending is billed by use, at cost-level rates (email is $0.001 each).',
    small: '14 days free. Cancel any time.',
  },
  cta: { text: 'Start your 14-day trial', href: 'https://stackapp.co/pricing/?utm_source=pagestack&utm_medium=editor&utm_campaign=upgrades' },
  footnote: 'Coming to PageStack: send your form submissions straight into Stack.',
};

/** Where the opt-in on the welcome card sends an address, and only when the person ticks the box. */
export const SUBSCRIBE_URL = 'https://pagestack.dev/api/subscribe';
