/**
 * Company contact details — owner approval A-4 (2026-11-24), under Doc 06
 * sections 193 and 197 and Doc 04 section 5 (the canonical Contact branch).
 *
 * The address is published exactly as the owner confirmed it. It carries no
 * apartment number, and none may be added.
 *
 * Proposal 1 (P-03), approved by the owner 2026-12-02, restructured this
 * page into the two routes a visitor can actually have: general enquiries
 * and recruitment, kept visibly separate so public mail no longer arrives
 * addressed as if it were an application. Each route publishes its own
 * mailbox: the general-enquiries mailbox below (info@cybervalida.com,
 * published under roadmap item F1 once the address existed) and the
 * recruitment mailbox. The general section also keeps the published
 * postal route.
 */
export const CONTACT_META = {
  title: 'Contact | Valida',
  description: 'Contact Valida MB by email, and find the company address in Lithuania.',
};

export const CONTACT_HEADING = 'Contact';

/** The fragment id of the General Enquiries section — the header CTA's target. */
export const GENERAL_ENQUIRIES_ID = 'general-enquiries';

export const GENERAL_ENQUIRIES = {
  heading: 'General Enquiries',
  intro:
    'Questions about Valida’s services — or anything else that is not about a role or an application — belong here. To help an enquiry reach the right place, say what it is about, which system or question it concerns, and how to reply to you.',
  mailboxIntro: 'For general enquiries, use the general enquiries mailbox:',
  note: 'This page has no contact form. Written correspondence can also be sent to the company address below.',
};

export const GENERAL_ENQUIRIES_EMAIL = 'info@cybervalida.com';

export const CONTACT_EMAIL = 'careers@cybervalida.com';

export const RECRUITMENT = {
  heading: 'Recruitment',
  intro: 'For careers and application enquiries, use the recruitment mailbox:',
  note: 'This mailbox is for roles and applications only. General enquiries belong in the section above, not in this mailbox.',
  careersPrompt: 'Published roles, and the application form for each one, are on the Careers page:',
  careersLinkLabel: 'Careers',
};

export const COMPANY_ADDRESS_HEADING = 'Company Address';

export const COMPANY_ADDRESS_LINES = Object.freeze([
  'Valida MB',
  'Arkos g. 1',
  'Avižienių sen.',
  'LT-14180 Klevinės k.',
  'Lithuania',
]);
