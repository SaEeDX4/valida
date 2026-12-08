import { Link } from 'react-router';
import Container from '../components/layout/Container/Container.jsx';
import Section, { SectionEyebrow } from '../components/layout/Section/Section.jsx';
import TextLink from '../components/ui/TextLink/TextLink.jsx';
import PageMeta from '../components/seo/PageMeta.jsx';
import { STATIC_HEADS } from '../seo/routeHeads.js';
import { ROUTES } from '../routes/paths.js';
import {
  ADDRESS,
  ASK,
  CLOSING,
  DISCLOSURE_EMAIL,
  HANDLING,
  HANDLING_PROCESS_PATH,
  HERO,
  INCLUDE,
  SAFE_HARBOUR,
  SCOPE,
  SECURITY_TXT_HREF,
} from './DisclosurePage.content.js';
import styles from './DisclosurePage.module.css';

/**
 * Disclosure — Proposal 6 (roadmap item C1): the responsible-disclosure
 * route, stated in full. The page is deliberately short and factual:
 * the address first, then scope, what a report should contain, how
 * reports are handled (by reference to the published process in How We
 * Build, never restated — HWB-34b), what is asked of reporters, and the
 * safe-harbour commitment that answers those asks (adopted by the
 * company on 2026-12-08).
 * The same route is served in machine-readable form at
 * /.well-known/security.txt, and the How We Build reporting slot
 * carries it in short form; the three surfaces are pinned to each
 * other by their tests.
 */

function SectionHead({ eyebrow, heading, headingId }) {
  return (
    <div className={styles.sectionHead}>
      <SectionEyebrow>{eyebrow}</SectionEyebrow>
      <h2 id={headingId} className={`t-h2 ${styles.sectionHeading}`}>
        {heading}
      </h2>
    </div>
  );
}

function PlainList({ items }) {
  return (
    <ul className={styles.list}>
      {items.map((item) => (
        <li key={item} className={`t-body ${styles.listItem}`}>
          {item}
        </li>
      ))}
    </ul>
  );
}

export default function DisclosurePage() {
  return (
    <>
      <PageMeta {...STATIC_HEADS.DISCLOSURE} />

      {/* PAGE HEAD: the route, and the address itself — one click from landing */}
      <section className={styles.hero} aria-labelledby="disclosure-heading">
        <Container width="wide">
          <div className={styles.heroInner}>
            <SectionEyebrow>{HERO.eyebrow}</SectionEyebrow>
            <h1 id="disclosure-heading" className={`t-h1 ${styles.heroHeading}`}>
              {HERO.heading}
            </h1>
            <span className={styles.heroRule} aria-hidden="true" />
            <p className={`t-body-lg ${styles.heroBody}`}>{HERO.intro}</p>
            <div className={styles.addressBlock}>
              <h2 className={`t-h3 ${styles.addressHeading}`}>{ADDRESS.heading}</h2>
              <p className={`t-body ${styles.addressLead}`}>{ADDRESS.lead}</p>
              <p className={`t-h3 ${styles.addressEmail}`}>
                <TextLink href={`mailto:${DISCLOSURE_EMAIL}`}>{DISCLOSURE_EMAIL}</TextLink>
              </p>
              <p className={`t-body ${styles.addressFollow}`}>{ADDRESS.follow}</p>
              <p>
                <TextLink href={SECURITY_TXT_HREF}>{ADDRESS.securityTxtLabel}</TextLink>
              </p>
            </div>
          </div>
        </Container>
      </section>

      {/* SCOPE */}
      <Section spacing="lg" surface="secondary" aria-labelledby="disclosure-scope-heading">
        <Container width="wide">
          <SectionHead eyebrow="Scope" heading={SCOPE.heading} headingId="disclosure-scope-heading" />
          <p className={`t-body-lg ${styles.summary}`}>{SCOPE.intro}</p>
          <PlainList items={SCOPE.items} />
          <p>
            <TextLink as={Link} to={ROUTES.PRODUCTS}>
              {SCOPE.productsLinkLabel}
            </TextLink>
          </p>
          <p className={`t-body ${styles.paragraph}`}>{SCOPE.follow}</p>
        </Container>
      </Section>

      {/* WHAT TO INCLUDE */}
      <Section spacing="lg" aria-labelledby="disclosure-include-heading">
        <Container width="wide">
          <SectionHead eyebrow="The report" heading={INCLUDE.heading} headingId="disclosure-include-heading" />
          <p className={`t-body-lg ${styles.summary}`}>{INCLUDE.intro}</p>
          <PlainList items={INCLUDE.items} />
          <p className={`t-body ${styles.paragraph}`}>{INCLUDE.follow}</p>
        </Container>
      </Section>

      {/* HOW REPORTS ARE HANDLED — by reference to the published process (HWB-34b) */}
      <Section spacing="lg" surface="secondary" aria-labelledby="disclosure-handling-heading">
        <Container width="wide">
          <SectionHead eyebrow="Handling" heading={HANDLING.heading} headingId="disclosure-handling-heading" />
          <div className={styles.prose}>
            {HANDLING.paragraphs.map((paragraph) => (
              <p key={paragraph} className={`t-body ${styles.paragraph}`}>
                {paragraph}
              </p>
            ))}
          </div>
          <p>
            <TextLink as={Link} to={HANDLING_PROCESS_PATH}>
              {HANDLING.processLinkLabel}
            </TextLink>
          </p>
        </Container>
      </Section>

      {/* WHAT WE ASK OF REPORTERS */}
      <Section spacing="lg" aria-labelledby="disclosure-ask-heading">
        <Container width="wide">
          <SectionHead eyebrow="Reporters" heading={ASK.heading} headingId="disclosure-ask-heading" />
          <p className={`t-body-lg ${styles.summary}`}>{ASK.intro}</p>
          <PlainList items={ASK.items} />
        </Container>
      </Section>

      {/* SAFE HARBOUR — the commitment that answers the asks (adopted 2026-12-08) */}
      <Section spacing="lg" surface="secondary" aria-labelledby="disclosure-safe-harbour-heading">
        <Container width="wide">
          <SectionHead eyebrow="Our commitment" heading={SAFE_HARBOUR.heading} headingId="disclosure-safe-harbour-heading" />
          <div className={styles.prose}>
            {SAFE_HARBOUR.paragraphs.map((paragraph) => (
              <p key={paragraph} className={`t-body ${styles.paragraph}`}>
                {paragraph}
              </p>
            ))}
          </div>
        </Container>
      </Section>

      {/* CLOSING: everything that is not a security report goes to Contact */}
      <Section spacing="lg" aria-labelledby="disclosure-closing-heading">
        <Container width="wide">
          <SectionHead eyebrow="Other routes" heading={CLOSING.heading} headingId="disclosure-closing-heading" />
          <p className={`t-body ${styles.paragraph}`}>{CLOSING.body}</p>
          <p>
            <TextLink as={Link} to={CLOSING.href}>
              {CLOSING.linkLabel}
            </TextLink>
          </p>
        </Container>
      </Section>
    </>
  );
}
