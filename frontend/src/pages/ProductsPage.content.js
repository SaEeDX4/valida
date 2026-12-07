/**
 * Products copy — Proposal 4 of the website programme (roadmap item B1),
 * approved by the owner 2026-12-06. Direction A, "The Showcase": the
 * /products index and one page per listed product, under the two-layer
 * brand of the website strategy — Valida is the security company; its
 * products carry the "Built by Valida" badge, a trust mark about how a
 * product is built, never a claim about what the product is.
 *
 * CLAIM CONTROL (02_BRAND_TRUTH_AND_CLAIMS.md) applies to this copy
 * exactly as it does to the canonical decks:
 *
 *   - No client, customer, case study, metric, certification, award,
 *     testimonial, rating, user count, price or outcome is stated or
 *     implied anywhere in this module. Prices are never restated here:
 *     they live on the product's own site, and the pages here say so.
 *   - Eagergo's facts — its modules, its slogan, its availability and
 *     every line of its privacy & security summary — are taken from
 *     Eagergo's own published pages at eagergo.com, including its privacy
 *     notice (last updated 6 December 2026), checked on 2026-12-06. The
 *     summary simplifies that notice; it never contradicts it, and where
 *     the notice is silent the summary is silent too.
 *   - The future security products are named nowhere: no name, feature,
 *     date or price exists for them today, so the index carries one
 *     honest in-development panel and nothing more. No "coming soon"
 *     cards, no placeholder products.
 *   - The badge wording states what the badge certifies, who signs it
 *     off (Valida's security function) and what it does not mean, in the
 *     terms the products UX requirements (UX-18) fix.
 */

import { ROUTES } from '../routes/paths.js';

export const PRODUCTS_META = {
  title: 'Products | Valida',
  description:
    'Products built by Valida: Eagergo, an AI interview-preparation platform carrying the Built by Valida badge, and Valida’s own security products, published as they are ready.',
};

export const PRODUCTS_INDEX = {
  eyebrow: 'PRODUCTS',
  heading: 'Software built by a security company.',
  intro:
    'Alongside its security work, Valida builds software of its own. Products that are security tools are published here under Valida’s name; the rest carry the Built by Valida badge and state their category plainly — beginning with Eagergo.',
  featureCta: 'Explore Eagergo',
  backToIndex: 'All products',
};

/**
 * The group labels of the two-layer brand. A product record names its
 * group by key; the label is stated once, here, so the index card, the
 * detail eyebrow and the group rationale can never drift apart (UX-35).
 */
export const PRODUCT_GROUPS = Object.freeze({
  security: 'Security products',
  more: 'More from Valida',
});

/**
 * The "More from Valida" rationale, printed beside the group (the
 * Cloudflare pattern the products research adopted): the non-core group
 * is not hidden or renamed into jargon — it is labelled, with the reason
 * printed next to it.
 */
export const MORE_FROM_VALIDA = {
  rationale:
    'More from Valida is where the products that are not security tools live. They are published under the Built by Valida badge rather than under the Valida name alone, so the distinction is never blurred: the badge speaks for how a product is built, not for what it is.',
};

/**
 * The security group's launch state: one honest panel, not slots for
 * products that cannot yet be described. It carries no badge (UX-19),
 * no names and no dates — only the bridge to the services through which
 * the same expertise is available today.
 */
export const SECURITY_PRODUCTS_PANEL = {
  eyebrow: 'SECURITY PRODUCTS',
  heading: 'In development',
  statusLabel: 'In development',
  body: 'Valida’s first security products are in development. No names or dates are announced: a security product is published here when it can be described truthfully, with its data practices stated on its own page. Until then, the expertise behind those products is available today as an engagement.',
  linkLabel: 'Explore our services',
};

/** The anchor of the badge summary on the Products index (UX-17, HWB-07). */
export const BADGE_SECTION_ID = 'how-we-build';

/**
 * Where every badge instance on the site points: the full standard, on
 * its own page (Proposal 5, roadmap item C2). The Products section above
 * the anchor remains as the summary that defers to it (HWB-07): existing
 * links to /products#how-we-build still land on the summary, and the
 * summary offers the full page one click on.
 */
export const BADGE_EXPLAINER_PATH = ROUTES.HOW_WE_BUILD;

/**
 * "How we build" — the badge standard (UX-07, UX-18). This object is the
 * single source for the badge wording wherever it appears: the summary
 * section on this page and the full standard at /how-we-build both render
 * from it, so the short and long statements can never drift apart. It
 * states what the badge certifies, that sign-off sits with Valida's
 * security function, and what it does not mean.
 */
export const HOW_WE_BUILD = {
  eyebrow: 'BUILT BY VALIDA',
  heading: 'How we build',
  intro:
    'Built by Valida is Valida’s own mark, and it is earned rather than assigned: a product carries it only when Valida’s security function has signed the product off against the standard on this page.',
  principles: [
    {
      icon: 'shieldCheck',
      heading: 'A secure development lifecycle',
      body: 'Design and code are reviewed against the same expectations Valida applies in its security engineering work: trust boundaries stated, least privilege by default.',
    },
    {
      icon: 'check',
      heading: 'Vulnerabilities are handled, not shelved',
      body: 'A weakness found in a badged product enters Valida’s own vulnerability process — recorded, prioritised and addressed — rather than being quietly set aside.',
    },
    {
      icon: 'check',
      heading: 'Privacy copy held to account',
      body: 'What a badged product says about your data is checked against what the product actually does. Its summary on this site is written from its own published privacy notice.',
    },
  ],
  criteriaHeading: 'What the badge does and does not mean',
  certifiesIntro: 'The badge records three things about a product:',
  certifies: [
    'It was built under Valida’s secure development lifecycle.',
    'Its vulnerabilities are handled under Valida’s own process.',
    'Its privacy copy is held to Valida’s standard of honesty — stated from the product’s own notice, never embellished.',
  ],
  signoff: 'Sign-off sits with Valida’s security function — the same function that signs off Valida’s security work.',
  notMeans:
    'The badge is not a third-party certification, and it is not a promise that a product has no vulnerabilities. It never makes a product a security product: Eagergo prepares people for interviews, and the badge says nothing else about it.',
};

/** The anchor of the privacy & security summary on a product page (UX-11). */
export const PRIVACY_SECTION_ID = 'data-and-security';

/**
 * The listed products, in index order. One record is the whole of a
 * product's public facts on this site: the index feature and the detail
 * page render from the same record, so a product's facts are stated
 * once, in one place (UX-35).
 *
 * `status` is the product's lifecycle state (live / in-development /
 * retired); `privacyFacts` is the mandatory summary — a product without
 * a complete set of facts cannot be listed (UX-10, enforced by test).
 */
export const PRODUCTS = Object.freeze([
  Object.freeze({
    slug: 'eagergo',
    name: 'Eagergo',
    description:
      'An AI interview-preparation platform built by Valida — what Eagergo does, how it handles your data, and where to get it.',
    group: 'more',
    status: 'live',
    statusLabel: 'Live',
    statusTone: 'success',
    badge: true,
    lead: 'An AI interview-preparation platform: one workspace for your career profile, CV, coaching, job search, applications, interview preparation and live assistance.',
    heroLead:
      'One workspace for your career profile, CV, coaching, job search, applications, interview preparation, live assistance and follow-up — under one account, on one confirmed profile.',
    categoryLine:
      'Built by Valida, a cybersecurity company. Eagergo is an interview-preparation platform — it is not a security product.',
    slogan: 'You’ve Got What It Takes. Go Get That Job.',
    trustLine:
      'Your interview audio is never recorded or stored, and your career data lives in your own account. The full summary is on Eagergo’s page.',
    featureIntro:
      'Eagergo prepares job seekers for the interviews that decide their next role: it builds a CV from the facts you confirm, matches live job listings to your profile, rehearses you in mock interviews with a written report, and assists you while the real interview happens.',
    storyHeading: 'What it does',
    story: [
      'Eagergo is one product with eight modules sharing a single account and a single career profile. The profile holds the facts you enter and confirm about your experience and skills, and every module works from those same facts — so your CV, your job matches and your practice interviews never rest on three different versions of you.',
      'It is made for job seekers preparing for interviews. Eagergo prepares applications with you, from your profile; it never submits an application for you, and its suggestions are guidance to review — not a promise about any interview’s outcome.',
    ],
    featuresHeading: 'What you can do with it',
    features: [
      {
        name: 'Career Profile',
        description:
          'The facts about your experience and skills, entered and confirmed by you once, and carried across every module.',
      },
      {
        name: 'CV Builder',
        description:
          'Builds your CV only from the facts confirmed in your profile. You review everything before it goes anywhere.',
      },
      {
        name: 'Career Coach',
        description: 'Coaching that works from your confirmed profile and the goals you set in it.',
      },
      {
        name: 'Job Finder',
        description:
          'Live job listings, provided by Remotive, a public job board, matched against your profile.',
      },
      {
        name: 'Application Assistant',
        description: 'Prepares applications with you, from your profile — and never submits one for you.',
      },
      {
        name: 'Interview Preparation',
        description:
          'Mock interviews that rehearse you against real questions, with a session report afterwards: the questions asked, the suggestions shown, feedback and analysis.',
      },
      {
        name: 'Real-Time Interview Assistant',
        description:
          'Assistance during a live interview: suggestions as the conversation happens. Your audio is never recorded or stored.',
      },
      {
        name: 'Post-Interview Assistant',
        description:
          'Your session reports in one place after the interview — review them, export them, or delete them at any time.',
      },
    ],
    builtHeading: 'How Eagergo is built',
    built: [
      'Your account data is stored on Eagergo’s own servers and kept until you delete your account. Deleting your account erases your profile, documents, reports and settings with it.',
      'Documents you import — a CV or a job description — are processed in your browser, on your device. The file itself is not uploaded for processing, and a document you mark as session-only is never written to your account.',
      'Answer suggestions and transcription are generated by OpenAI, the AI provider Eagergo uses for those features. The text or audio a request needs is sent to that provider for that request; your data is never used to train AI models without your separate opt-in.',
    ],
    privacyEyebrow: 'DATA & SECURITY',
    privacyHeading: 'Privacy & security summary',
    privacyIntro:
      'The short version of Eagergo’s privacy notice, in the fixed wording every Valida product page uses. The full notice governs; this summary is written from it.',
    privacyFacts: [
      {
        label: 'Collects',
        statement:
          'Your email address and your sign-in and security settings; the career profile facts you enter or confirm, including any personal details you choose to add; CVs and documents you create or choose to save; your interview targets and the preparation packs built for them; session reports; the jobs you track and the applications you record; your coach goals; and your plan, balances and usage counts. Usage records are counts and timings only — never the content of your sessions.',
      },
      {
        label: 'Where it is processed',
        statement:
          'Your account data is stored on Eagergo’s own servers. Suggestions and transcription are processed by OpenAI, which receives the text or audio needed for the request. Job searches send your search terms to Remotive, the public job board that provides the live listings. Documents you import are processed in your browser, on your device.',
      },
      {
        label: 'How it is protected',
        statement:
          'Connections to Eagergo are encrypted in transit. Access to your account is protected by your password — the product requires at least 12 characters — and by a verified email address. One user’s data is never used in another user’s suggestions.',
      },
      {
        label: 'Payments',
        statement:
          'Payment card details are handled by the payment provider: Eagergo never sees or stores your full card number. Plans and prices are stated on eagergo.com, not here.',
      },
      {
        label: 'Your control',
        statement:
          'You can see everything stored in your account, correct your profile by editing it, and export your CVs and session reports. You can delete individual documents and reports at any time, or delete your whole account, which erases everything. Session reports are deleted automatically after your plan’s retention period: 14 days on the Trial plan, 365 days on Career Plus.',
      },
      {
        label: 'What we never do',
        statement:
          'Your interview audio is never recorded or stored. Your answers are kept only when you choose it, session by session. Report content is never used to train AI models, and your data is never used to train AI models without your separate opt-in. Eagergo does not use advertising or cross-site tracking cookies.',
      },
    ],
    privacyNotice: { label: 'Read Eagergo’s full privacy notice', href: 'https://eagergo.com/privacy' },
    getItHeading: 'Get Eagergo',
    availability: [
      { label: 'Where', statement: 'eagergo.com — a web app that runs in your browser.' },
      {
        label: 'Sign-up',
        statement:
          'On eagergo.com, with an email address and a password, or with Google. Sign-up does not happen on this site.',
      },
      {
        label: 'Plans',
        statement: 'A free Trial plan is available. The paid plans are described on eagergo.com.',
      },
    ],
    getItExpectation:
      'You will leave cybervalida.com and continue on Eagergo’s own site, where you can sign up. Eagergo’s terms and privacy notice apply there.',
    getItNotHappens:
      'Visiting Eagergo creates no Valida account and starts no services enquiry: the product sign-up there and an enquiry here are separate routes.',
    getIt: { label: 'Visit eagergo.com', href: 'https://eagergo.com' },
    companyHeading: 'Why Eagergo carries the badge',
    companyBody:
      'Eagergo is a product of Valida MB — the same company behind the services on this site. It carries the Built by Valida badge because it was built under Valida’s secure development lifecycle, its vulnerabilities are handled under Valida’s own process, and its privacy copy is held to Valida’s standard of honesty; sign-off sits with Valida’s security function. The badge is not a third-party certification, it is not a promise that the product has no vulnerabilities, and it does not make Eagergo a security product.',
    moreHeading: 'More products',
    moreBody:
      'Eagergo is the only product listed today. Valida’s security products are in development; its security expertise is available now as a service.',
    media: {
      // No presentable screenshot is published yet (checked 2026-12-06):
      // eagergo.com publishes no screenshot assets, so the media frame
      // renders the module panel below until a real capture of the live
      // product is approved. Never a mock-up, stock or generated image.
      screenshot: null,
      mark: '/products/eagergo/eagergo-icon-512.png',
      markAlt: 'The Eagergo app icon',
      panelHeading: 'One account, eight modules',
      modules: [
        'Career Profile',
        'CV Builder',
        'Career Coach',
        'Job Finder',
        'Applications',
        'Interview Prep',
        'Real-Time Assistant',
        'Post-Interview',
      ],
      caption: 'The Eagergo mark, and the eight modules of the product’s single workspace.',
      alt: 'The Eagergo app icon above the names of its eight modules: Career Profile, CV Builder, Career Coach, Job Finder, Applications, Interview Prep, Real-Time Assistant and Post-Interview.',
    },
  }),
]);

export const PRODUCT_BY_SLUG = Object.freeze(
  Object.fromEntries(PRODUCTS.map((product) => [product.slug, product])),
);

/** Page title for a product detail page, in the site’s title pattern. */
export function productTitle(product) {
  return `${product.name} | Valida`;
}

/** Meta description for a product detail page: the record's own description. */
export function productDescription(product) {
  return product.description;
}
