/**
 * Canonical Careers copy — 06_CONTENT_COPY_DECK.md sections 77-93. Verbatim.
 * No benefit, perk, culture, team-size, hiring-volume or promotion claim
 * appears here; the canonical deck asserts none.
 */
export const CAREERS_META = {
  title: 'Careers at Valida | Open Technology & Cybersecurity Roles', // s77
  description:
    'Explore current opportunities at Valida and view detailed information for published technology and cybersecurity roles.', // s78
};

export const CAREERS_HERO = {
  eyebrow: 'CAREERS AT VALIDA', // s79
  heading: 'Work on technology that is built to be trusted.', // s80
  body: 'Valida is building a security-focused technology platform and the engineering foundations around it. Current opportunities are published here with the role information candidates need to make an informed decision.', // s81
};

export const WORK_CONTEXT = {
  eyebrow: 'WORKING AT VALIDA', // s82
  heading: 'Deliberate work. Real systems.', // s83
  paragraphs: [
    'Our technical direction values clear architecture, security-conscious engineering, maintainable implementation, and evidence that systems actually work.',
    'As Valida grows, its engineering work will continue across cybersecurity, software, infrastructure, R&D, and the digital platform supporting company operations.',
  ], // s84
};

export const OPEN_ROLES = {
  heading: 'Open Roles', // s85
  intro: 'Current published opportunities are listed below.', // s86
  loadingStatus: 'Loading open roles…', // s88
  viewRoleCta: 'View Role', // s87
  empty: {
    heading: 'No open roles right now.',
    body: 'There are currently no published positions at Valida. When a role opens, the details will be posted here.',
    // Secondary actions so the empty state is not a dead end (P-05). They
    // promise nothing about future roles — they only route the visitor to
    // pages that exist today.
    aboutAction: 'Learn more about Valida',
    contactAction: 'Contact us',
  }, // s89
  error: {
    heading: 'Open roles are temporarily unavailable.',
    body: 'We couldn’t load the current list of positions. Please try again.',
    retry: 'Try Again',
  }, // s90
};

export const RECRUITMENT_PROCESS = {
  heading: 'A clear application process.', // s91
  paragraphs: [
    'Each published position includes its role details and application path. When you apply, submit the requested information through the Valida application form for that specific role.',
    'Application availability depends on the current status of the position.',
  ], // s92
};

export const PRIVACY_NOTE = {
  text: 'Applicant information is handled according to the Valida Privacy Notice.',
  linkLabel: 'Privacy Notice',
}; // s93
