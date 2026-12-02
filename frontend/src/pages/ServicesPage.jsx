import { Link } from 'react-router';
import Container from '../components/layout/Container/Container.jsx';
import Section, { SectionEyebrow } from '../components/layout/Section/Section.jsx';
import Button from '../components/ui/Button/Button.jsx';
import TextLink from '../components/ui/TextLink/TextLink.jsx';
import PageMeta from '../components/seo/PageMeta.jsx';
import { STATIC_HEADS } from '../seo/routeHeads.js';
import { CONTACT_GENERAL_ENQUIRIES_PATH, serviceRoute } from '../routes/paths.js';
import { SERVICES, SERVICES_CTA, SERVICES_INDEX } from './ServicesPage.content.js';
import styles from './ServicesPage.module.css';

/**
 * Services — Proposal 1 of the UI/UX review (P-01), owner approval
 * 2026-12-02.
 *
 * The index of the client path: the seven canonical capability areas of
 * Home (Doc 06 sections 21-30), each now with somewhere to go — its own
 * Service Detail page stating what the area covers, what an engagement in
 * it is structured to produce, and how that engagement is shaped.
 *
 * The heading and introduction are the canonical capability statement
 * itself, imported through ServicesPage.content.js, so Home and Services
 * make the same statement in the same words. Claim control is documented
 * in the content module: no client, metric, certification or outcome is
 * stated or implied.
 *
 * Layout follows the Home capability architecture (Doc 05 section 47): a
 * dominant statement plus an indexed technical list — here the list is
 * navigable, which is the one deliberate difference.
 */
export default function ServicesPage() {
  return (
    <>
      <PageMeta {...STATIC_HEADS.SERVICES} />

      {/* 1 — STATEMENT */}
      <section className={styles.hero} aria-labelledby="services-heading">
        <Container width="wide">
          <div className={styles.heroInner}>
            <SectionEyebrow>{SERVICES_INDEX.eyebrow}</SectionEyebrow>
            <h1 id="services-heading" className={`t-h1 ${styles.heroHeading}`}>
              {SERVICES_INDEX.heading}
            </h1>
            <span className={styles.heroRule} aria-hidden="true" />
            <p className={`t-body-lg ${styles.heroBody}`}>{SERVICES_INDEX.intro}</p>
          </div>
        </Container>
      </section>

      {/* 2 — THE SEVEN AREAS */}
      <Section spacing="lg" aria-label="Service areas">
        <Container width="wide">
          <ul className={styles.serviceList}>
            {SERVICES.map((service, index) => (
              <li key={service.slug} className={styles.serviceItem}>
                <span className={`t-mono ${styles.serviceIndex}`} aria-hidden="true">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <div>
                  <h2 className={`t-h3 ${styles.serviceTitle}`}>
                    <Link className={styles.serviceLink} to={serviceRoute(service.slug)}>
                      {service.title}
                    </Link>
                  </h2>
                  <p className={`t-body ${styles.serviceBody}`}>{service.lead}</p>
                  <TextLink as={Link} to={serviceRoute(service.slug)} className={styles.serviceCta}>
                    {SERVICES_INDEX.itemCta}
                  </TextLink>
                </div>
              </li>
            ))}
          </ul>
        </Container>
      </Section>

      {/* 3 — ENQUIRY ROUTE */}
      <Section spacing="lg" surface="secondary" aria-labelledby="services-cta-heading">
        <Container width="wide">
          <div className={styles.cta}>
            <SectionEyebrow>{SERVICES_CTA.eyebrow}</SectionEyebrow>
            <h2 id="services-cta-heading" className={`t-h2 ${styles.ctaHeading}`}>
              {SERVICES_CTA.heading}
            </h2>
            <p className={`t-body-lg ${styles.ctaBody}`}>{SERVICES_CTA.body}</p>
            <div>
              <Button as={Link} href={CONTACT_GENERAL_ENQUIRIES_PATH} variant="primary" size="large">
                {SERVICES_CTA.cta}
              </Button>
            </div>
          </div>
        </Container>
      </Section>
    </>
  );
}
