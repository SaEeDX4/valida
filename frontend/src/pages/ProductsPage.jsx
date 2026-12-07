import { Link } from 'react-router';
import Container from '../components/layout/Container/Container.jsx';
import Section, { SectionEyebrow } from '../components/layout/Section/Section.jsx';
import Button from '../components/ui/Button/Button.jsx';
import Icon from '../components/ui/Icon/Icon.jsx';
import PageMeta from '../components/seo/PageMeta.jsx';
import { STATIC_HEADS } from '../seo/routeHeads.js';
import { CONTACT_GENERAL_ENQUIRIES_PATH } from '../routes/paths.js';
import { SERVICES_CTA } from './ServicesPage.content.js';
import {
  BADGE_EXPLAINER_PATH,
  BADGE_SECTION_ID,
  HOW_WE_BUILD,
  MORE_FROM_VALIDA,
  PRODUCTS,
  PRODUCTS_INDEX,
} from './ProductsPage.content.js';
import { STANDARD_LINK_LABEL } from './HowWeBuildPage.content.js';
import ProductFeature from '../features/products/components/ProductFeature.jsx';
import InDevelopmentPanel from '../features/products/components/InDevelopmentPanel.jsx';
import styles from './ProductsPage.module.css';

/**
 * Products — Proposal 4 (roadmap item B1), owner approval 2026-12-06.
 * Direction A, "The Showcase".
 *
 * The index of the products layer, in the reading order the two-layer
 * brand needs: the build discipline first (the statement hero), then
 * the proof — one real, shipped product, shown large — then the
 * security future, honestly labelled, then what the Built by Valida
 * badge means, then the services enquiry route, untouched. The page
 * carries no outbound link: leaving the site happens only from a
 * product's own page (UX-15).
 *
 * Copy lives in ProductsPage.content.js under the claim-control rules
 * documented there.
 */
export default function ProductsPage() {
  const liveProducts = PRODUCTS.filter((product) => product.status === 'live');

  return (
    <>
      <PageMeta {...STATIC_HEADS.PRODUCTS} />

      {/* 1 — STATEMENT */}
      <section className={styles.hero} aria-labelledby="products-heading">
        <Container width="wide">
          <div className={styles.heroInner}>
            <SectionEyebrow>{PRODUCTS_INDEX.eyebrow}</SectionEyebrow>
            <h1 id="products-heading" className={`t-h1 ${styles.heroHeading}`}>
              {PRODUCTS_INDEX.heading}
            </h1>
            <span className={styles.heroRule} aria-hidden="true" />
            <p className={`t-body-lg ${styles.heroBody}`}>{PRODUCTS_INDEX.intro}</p>
          </div>
        </Container>
      </section>

      {/* 2 — THE LIVE PRODUCTS, FEATURED */}
      <Section spacing="lg" aria-label="Featured products">
        <Container width="wide">
          <p className={`t-body ${styles.rationale}`}>{MORE_FROM_VALIDA.rationale}</p>
          <div className={styles.features}>
            {liveProducts.map((product) => (
              <ProductFeature key={product.slug} product={product} />
            ))}
          </div>
        </Container>
      </Section>

      {/* 3 — SECURITY PRODUCTS, IN DEVELOPMENT */}
      <Section spacing="lg" surface="secondary" aria-label="Security products">
        <Container width="wide">
          <InDevelopmentPanel />
        </Container>
      </Section>

      {/* 4 — HOW WE BUILD: THE BADGE, SUMMARISED. The full standard lives
          on its own page (Proposal 5, HWB-07); this section stays as the
          summary the published anchor promises, and defers to it. */}
      <Section
        spacing="lg"
        id={BADGE_SECTION_ID}
        aria-labelledby="how-we-build-heading"
      >
        <Container width="wide">
          <div className={styles.buildHead}>
            <SectionEyebrow>{HOW_WE_BUILD.eyebrow}</SectionEyebrow>
            <h2 id="how-we-build-heading" className={`t-h2 ${styles.buildHeading}`}>
              {HOW_WE_BUILD.heading}
            </h2>
            <p className={`t-body-lg ${styles.buildIntro}`}>{HOW_WE_BUILD.intro}</p>
          </div>

          <div className={styles.principles}>
            {HOW_WE_BUILD.principles.map((principle) => (
              <div key={principle.heading} className={styles.principle}>
                <Icon name={principle.icon} size="lg" className={styles.principleIcon} />
                <h3 className={`t-h3 ${styles.principleHeading}`}>{principle.heading}</h3>
                <p className={`t-body ${styles.principleBody}`}>{principle.body}</p>
              </div>
            ))}
          </div>

          <div className={styles.criteria}>
            <p className={`t-body ${styles.criteriaIntro}`}>{HOW_WE_BUILD.certifiesIntro}</p>
            <ul className={styles.certifies}>
              {HOW_WE_BUILD.certifies.map((item) => (
                <li key={item} className={`t-body ${styles.certifyItem}`}>
                  <Icon name="check" size="sm" className={styles.certifyIcon} />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <div>
              <Button as={Link} href={BADGE_EXPLAINER_PATH} variant="secondary" size="standard">
                {STANDARD_LINK_LABEL}
              </Button>
            </div>
          </div>
        </Container>
      </Section>

      {/* 5 — ENQUIRY ROUTE */}
      <Section spacing="lg" surface="secondary" aria-labelledby="products-cta-heading">
        <Container width="wide">
          <div className={styles.cta}>
            <SectionEyebrow>{SERVICES_CTA.eyebrow}</SectionEyebrow>
            <h2 id="products-cta-heading" className={`t-h2 ${styles.ctaHeading}`}>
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
