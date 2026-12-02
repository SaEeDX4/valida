import { Link, useParams } from 'react-router';
import Container from '../components/layout/Container/Container.jsx';
import Section, { SectionEyebrow } from '../components/layout/Section/Section.jsx';
import Button from '../components/ui/Button/Button.jsx';
import TextLink from '../components/ui/TextLink/TextLink.jsx';
import PageMeta from '../components/seo/PageMeta.jsx';
import { serviceDetailHead } from '../seo/routeHeads.js';
import { CONTACT_GENERAL_ENQUIRIES_PATH, ROUTES, serviceRoute } from '../routes/paths.js';
import NotFoundPage from './NotFoundPage.jsx';
import {
  DELIVERABLES_HEADING,
  DELIVERABLES_INTRO,
  ENGAGEMENT_HEADING,
  MORE_SERVICES_HEADING,
  SCOPE_HEADING,
  SERVICES,
  SERVICE_BY_SLUG,
  SERVICES_CTA,
  SERVICES_INDEX,
} from './ServicesPage.content.js';
import styles from './ServiceDetailPage.module.css';

/**
 * Service Detail — Proposal 1 of the UI/UX review (P-01), owner approval
 * 2026-12-02.
 *
 * One page per canonical capability area: what the area covers, what an
 * engagement in it is structured to produce, and how that engagement is
 * shaped — the three things P-01 found a buyer could not read anywhere.
 * All copy lives in ServicesPage.content.js under the claim-control rules
 * documented there.
 *
 * The areas are fixed content, so an unknown slug is simply a page that
 * does not exist: the page renders the application's own 404 state, and
 * the document server answers the same URL with a real 404 and the
 * NOT_FOUND head (server/renderDocument.js).
 */
export default function ServiceDetailPage() {
  const { serviceSlug } = useParams();
  const service = SERVICE_BY_SLUG[serviceSlug];

  if (!service) return <NotFoundPage />;

  const others = SERVICES.filter((candidate) => candidate.slug !== service.slug);

  return (
    <>
      <PageMeta {...serviceDetailHead(service)} />

      {/* 1 — THE AREA */}
      <section className={styles.hero} aria-labelledby="service-heading">
        <Container width="wide">
          <div className={styles.heroInner}>
            <SectionEyebrow>{SERVICES_INDEX.eyebrow}</SectionEyebrow>
            <h1 id="service-heading" className={`t-h1 ${styles.heroHeading}`}>
              {service.title}
            </h1>
            <span className={styles.heroRule} aria-hidden="true" />
            <p className={`t-body-lg ${styles.heroBody}`}>{service.lead}</p>
          </div>
        </Container>
      </section>

      {/* 2 — SCOPE */}
      <Section spacing="lg" aria-labelledby="service-scope-heading">
        <Container width="wide">
          <div className={styles.split}>
            <h2 id="service-scope-heading" className={`t-h2 ${styles.splitHeading}`}>
              {SCOPE_HEADING}
            </h2>
            <div className={styles.splitBody}>
              {service.scope.map((paragraph) => (
                <p key={paragraph} className={`t-body-lg ${styles.paragraph}`}>
                  {paragraph}
                </p>
              ))}
            </div>
          </div>
        </Container>
      </Section>

      {/* 3 — DELIVERABLES */}
      <Section spacing="lg" surface="secondary" aria-labelledby="service-deliverables-heading">
        <Container width="wide">
          <div className={styles.split}>
            <div>
              <h2 id="service-deliverables-heading" className={`t-h2 ${styles.splitHeading}`}>
                {DELIVERABLES_HEADING}
              </h2>
              <p className={`t-body ${styles.splitIntro}`}>{DELIVERABLES_INTRO}</p>
            </div>
            <ul className={styles.deliverables}>
              {service.deliverables.map((item) => (
                <li key={item} className={`t-body ${styles.deliverable}`}>
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </Container>
      </Section>

      {/* 4 — ENGAGEMENT SHAPE */}
      <Section spacing="lg" aria-labelledby="service-engagement-heading">
        <Container width="wide">
          <div className={styles.split}>
            <h2 id="service-engagement-heading" className={`t-h2 ${styles.splitHeading}`}>
              {ENGAGEMENT_HEADING}
            </h2>
            <div className={styles.splitBody}>
              <p className={`t-body-lg ${styles.paragraph}`}>{service.engagement}</p>
            </div>
          </div>
        </Container>
      </Section>

      {/* 5 — ENQUIRY ROUTE */}
      <Section spacing="lg" surface="secondary" aria-labelledby="service-cta-heading">
        <Container width="wide">
          <div className={styles.cta}>
            <SectionEyebrow>{SERVICES_CTA.eyebrow}</SectionEyebrow>
            <h2 id="service-cta-heading" className={`t-h2 ${styles.ctaHeading}`}>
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

      {/* 6 — THE OTHER AREAS */}
      <Section spacing="lg" aria-labelledby="service-more-heading">
        <Container width="wide">
          <h2 id="service-more-heading" className={`t-h2 ${styles.moreHeading}`}>
            {MORE_SERVICES_HEADING}
          </h2>
          <ul className={styles.moreList}>
            {others.map((other) => (
              <li key={other.slug} className={styles.moreItem}>
                <TextLink as={Link} to={serviceRoute(other.slug)}>
                  {other.title}
                </TextLink>
              </li>
            ))}
          </ul>
          <p className={styles.allServices}>
            <TextLink as={Link} to={ROUTES.SERVICES}>
              All services
            </TextLink>
          </p>
        </Container>
      </Section>
    </>
  );
}
