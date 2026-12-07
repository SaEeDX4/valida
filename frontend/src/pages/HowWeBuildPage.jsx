import { Link } from 'react-router';
import Container from '../components/layout/Container/Container.jsx';
import Section, { SectionEyebrow } from '../components/layout/Section/Section.jsx';
import TextLink from '../components/ui/TextLink/TextLink.jsx';
import Icon from '../components/ui/Icon/Icon.jsx';
import PageMeta from '../components/seo/PageMeta.jsx';
import { STATIC_HEADS } from '../seo/routeHeads.js';
import { ROUTES } from '../routes/paths.js';
import { HOW_WE_BUILD, PRODUCT_BY_SLUG } from './ProductsPage.content.js';
import {
  AT_A_GLANCE,
  BUILT,
  COLOPHON,
  CONTENTS,
  HERO,
  HWB_IDS,
  LIMITS,
  ONWARD,
  PRIVACY,
  SIGN_OFF,
  STANDARD_DOCUMENT,
  VULNERABILITIES,
} from './HowWeBuildPage.content.js';
import styles from './HowWeBuildPage.module.css';

/**
 * "How we build" — Proposal 5 (roadmap item C2), Direction 1, "The
 * Standard": the page is the standard behind the Built by Valida badge,
 * published as a versioned, clause-numbered document, and the deep link
 * every badge instance now points at (HWB-06). The badge wording renders
 * from HOW_WE_BUILD in ProductsPage.content.js — the single source the
 * /products summary also renders from — and this module's own copy is
 * in HowWeBuildPage.content.js, under the claim control documented
 * there.
 *
 * Section order is fixed by HWB-17: page head, the standard at a
 * glance, sign-off, how products are built, vulnerability handling,
 * privacy & honesty, what the badge does not mean, the closing block —
 * then the colophon. The page is not a primary-navigation item (HWB-02);
 * it is reached from the badge, the /products summary, About's
 * Engineering section and the footer.
 */

/** Label/statement rows — the PrivacyFacts pattern, as a document record. */
function RecordRows({ rows }) {
  return (
    <dl className={styles.record}>
      {rows.map((row) => (
        <div key={row.label} className={styles.recordRow}>
          <dt className={`t-mono ${styles.recordLabel}`}>{row.label}</dt>
          <dd className={`t-body ${styles.recordStatement}`}>{row.statement}</dd>
        </div>
      ))}
    </dl>
  );
}

/** A clause head: mono clause number and eyebrow above the section heading. */
function ClauseHead({ clause, eyebrow, heading, headingId }) {
  return (
    <div className={styles.clauseHead}>
      <p className={styles.clauseMeta}>
        <span className={`t-mono ${styles.clauseNumber}`} aria-hidden="true">
          {clause}
        </span>
        <SectionEyebrow>{eyebrow}</SectionEyebrow>
      </p>
      <h2 id={headingId} className={`t-h2 ${styles.clauseHeading}`}>
        {heading}
      </h2>
    </div>
  );
}

/** One badge principle, leading the section it belongs to. */
function PrincipleLead({ principle }) {
  return (
    <div className={styles.principle}>
      <Icon name={principle.icon} size="lg" className={styles.principleIcon} />
      <h3 className={`t-h3 ${styles.principleHeading}`}>{principle.heading}</h3>
      <p className={`t-body ${styles.principleBody}`}>{principle.body}</p>
    </div>
  );
}

export default function HowWeBuildPage() {
  const eagergo = PRODUCT_BY_SLUG.eagergo;

  return (
    <>
      <PageMeta {...STATIC_HEADS.HOW_WE_BUILD} />

      {/* 1 — PAGE HEAD: the mark, its scope, and the document record */}
      <section className={styles.hero} aria-labelledby="how-we-build-heading">
        <Container width="wide">
          <div className={styles.heroInner}>
            <SectionEyebrow>{HOW_WE_BUILD.eyebrow}</SectionEyebrow>
            <h1 id="how-we-build-heading" className={`t-h1 ${styles.heroHeading}`}>
              {HOW_WE_BUILD.heading}
            </h1>
            <span className={styles.heroRule} aria-hidden="true" />
            <p className={`t-body-lg ${styles.heroBody}`}>{HOW_WE_BUILD.intro}</p>
            <p className={`t-body-lg ${styles.heroBody}`}>{HERO.follow}</p>
            <p>
              <TextLink as={Link} to={ROUTES.PRODUCTS}>
                {HERO.productsLinkLabel}
              </TextLink>
            </p>
            <div className={styles.documentBlock}>
              <p className={`t-mono ${styles.documentLabel}`}>{STANDARD_DOCUMENT.label}</p>
              <RecordRows rows={STANDARD_DOCUMENT.rows} />
            </div>
          </div>
        </Container>
      </section>

      {/* 2 — THE STANDARD AT A GLANCE (clause 01) */}
      <Section
        spacing="lg"
        id={HWB_IDS.atAGlance}
        aria-labelledby="hwb-glance-heading"
        className={styles.anchored}
      >
        <Container width="wide">
          <ClauseHead
            clause={AT_A_GLANCE.clause}
            eyebrow={AT_A_GLANCE.eyebrow}
            heading={AT_A_GLANCE.heading}
            headingId="hwb-glance-heading"
          />
          <p className={`t-body-lg ${styles.summary}`}>{AT_A_GLANCE.summary}</p>
          <div className={styles.glance}>
            <p className={`t-body ${styles.glanceIntro}`}>{HOW_WE_BUILD.certifiesIntro}</p>
            <ul className={styles.certifies}>
              {HOW_WE_BUILD.certifies.map((item) => (
                <li key={item} className={`t-body ${styles.certifyItem}`}>
                  <Icon name="check" size="sm" className={styles.certifyIcon} />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <p className={`t-body ${styles.glanceBody}`}>{HOW_WE_BUILD.signoff}</p>
            <ul className={styles.limitsShort}>
              {AT_A_GLANCE.limitsShort.map((item) => (
                <li key={item} className={`t-body ${styles.limitShortItem}`}>
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </Container>
      </Section>

      {/* CONTENTS — after the page head and the glance, before sign-off (HWB-22) */}
      <Container width="wide">
        <nav aria-label={CONTENTS.label} className={styles.contents}>
          <p className={`t-mono ${styles.contentsLabel}`}>{CONTENTS.label}</p>
          <ul className={styles.contentsList}>
            {CONTENTS.entries.map((entry) => (
              <li key={entry.id}>
                <a className={`t-body ${styles.contentsLink}`} href={`#${entry.id}`}>
                  {entry.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </Container>

      {/* 3 — SIGN-OFF (clause 02) */}
      <Section
        spacing="lg"
        id={HWB_IDS.signOff}
        aria-labelledby="hwb-signoff-heading"
        className={styles.anchored}
      >
        <Container width="wide">
          <ClauseHead
            clause={SIGN_OFF.clause}
            eyebrow={SIGN_OFF.eyebrow}
            heading={SIGN_OFF.heading}
            headingId="hwb-signoff-heading"
          />
          <p className={`t-body-lg ${styles.summary}`}>{SIGN_OFF.summary}</p>
          <div className={styles.prose}>
            {SIGN_OFF.paragraphs.map((paragraph) => (
              <p key={paragraph} className={`t-body ${styles.paragraph}`}>
                {paragraph}
              </p>
            ))}
          </div>
          <div className={styles.documentBlock}>
            <p className={`t-mono ${styles.documentLabel}`}>{SIGN_OFF.recordLabel}</p>
            <RecordRows rows={SIGN_OFF.record} />
          </div>
          <p className={`t-body ${styles.recordFollow}`}>{SIGN_OFF.recordFollow}</p>
          <p className={styles.recordLinks}>
            {SIGN_OFF.recordLinks.map((link) => (
              <TextLink key={link.href} as={Link} to={link.href}>
                {link.label}
              </TextLink>
            ))}
          </p>
        </Container>
      </Section>

      {/* 4 — HOW PRODUCTS ARE BUILT (clause 03) */}
      <Section
        spacing="lg"
        surface="secondary"
        id={HWB_IDS.built}
        aria-labelledby="hwb-built-heading"
        className={styles.anchored}
      >
        <Container width="wide">
          <ClauseHead
            clause={BUILT.clause}
            eyebrow={BUILT.eyebrow}
            heading={BUILT.heading}
            headingId="hwb-built-heading"
          />
          <p className={`t-body-lg ${styles.summary}`}>{BUILT.summary}</p>
          <PrincipleLead principle={HOW_WE_BUILD.principles[0]} />
          <div className={styles.stages}>
            {BUILT.stages.map((stage, index) => (
              <div key={stage.name} className={styles.stage}>
                <p className={`t-mono ${styles.stageIndex}`} aria-hidden="true">
                  {String(index + 1).padStart(2, '0')}
                </p>
                <div className={styles.stageBody}>
                  <h3 className={`t-h3 ${styles.stageHeading}`}>{stage.name}</h3>
                  <p className={`t-body ${styles.stageSummary}`}>{stage.summary}</p>
                  {stage.paragraphs.map((paragraph) => (
                    <p key={paragraph} className={`t-body ${styles.paragraph}`}>
                      {paragraph}
                    </p>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <div className={styles.gates}>
            <h3 className={`t-h3 ${styles.gatesHeading}`}>{BUILT.gates.heading}</h3>
            <RecordRows rows={BUILT.gates.rows} />
          </div>
        </Container>
      </Section>

      {/* 5 — VULNERABILITY HANDLING (clause 04) */}
      <Section
        spacing="lg"
        id={HWB_IDS.vulnerabilities}
        aria-labelledby="hwb-vulnerabilities-heading"
        className={styles.anchored}
      >
        <Container width="wide">
          <ClauseHead
            clause={VULNERABILITIES.clause}
            eyebrow={VULNERABILITIES.eyebrow}
            heading={VULNERABILITIES.heading}
            headingId="hwb-vulnerabilities-heading"
          />
          <p className={`t-body-lg ${styles.summary}`}>{VULNERABILITIES.summary}</p>
          <PrincipleLead principle={HOW_WE_BUILD.principles[1]} />
          <ol className={styles.steps}>
            {VULNERABILITIES.steps.map((step, index) => (
              <li key={step.name} className={styles.step}>
                <span className={`t-mono ${styles.stepIndex}`} aria-hidden="true">
                  {String(index + 1).padStart(2, '0')}
                </span>
                <div>
                  <h3 className={`t-h4 ${styles.stepHeading}`}>{step.name}</h3>
                  <p className={`t-body ${styles.stepBody}`}>{step.body}</p>
                </div>
              </li>
            ))}
          </ol>
          <div className={styles.example}>
            <h3 className={`t-h3 ${styles.exampleHeading}`}>{VULNERABILITIES.exampleHeading}</h3>
            {VULNERABILITIES.example.map((paragraph) => (
              <p key={paragraph} className={`t-body ${styles.paragraph}`}>
                {paragraph}
              </p>
            ))}
            <p className={`t-body ${styles.paragraph}`}>{VULNERABILITIES.review}</p>
          </div>
          {/* The reporting slot (HWB-31): a distinct block whose content is
              exactly the current reporting route. C1 flipped its content in
              the content module only — same section, same position, same
              block (HWB-34a). Its links render in the recordLinks pattern:
              the route link goes through the router; the email and the
              security.txt file are plain anchors, because neither is a
              router route. */}
          <div className={styles.reportSlot}>
            <h3 className={`t-h3 ${styles.reportHeading}`}>{VULNERABILITIES.reportSlot.heading}</h3>
            <p className={`t-body ${styles.reportBody}`}>{VULNERABILITIES.reportSlot.body}</p>
            <p className={styles.recordLinks}>
              {VULNERABILITIES.reportSlot.links.map((link) =>
                link.kind === 'route' ? (
                  <TextLink key={link.href} as={Link} to={link.href}>
                    {link.label}
                  </TextLink>
                ) : (
                  <TextLink key={link.href} href={link.href}>
                    {link.label}
                  </TextLink>
                ),
              )}
            </p>
          </div>
        </Container>
      </Section>

      {/* 6 — PRIVACY & HONESTY (clause 05) */}
      <Section
        spacing="lg"
        surface="secondary"
        id={HWB_IDS.privacy}
        aria-labelledby="hwb-privacy-heading"
        className={styles.anchored}
      >
        <Container width="wide">
          <ClauseHead
            clause={PRIVACY.clause}
            eyebrow={PRIVACY.eyebrow}
            heading={PRIVACY.heading}
            headingId="hwb-privacy-heading"
          />
          <p className={`t-body-lg ${styles.summary}`}>{PRIVACY.summary}</p>
          <PrincipleLead principle={HOW_WE_BUILD.principles[2]} />
          <div className={styles.prose}>
            {PRIVACY.paragraphs.map((paragraph) => (
              <p key={paragraph} className={`t-body ${styles.paragraph}`}>
                {paragraph}
              </p>
            ))}
            <p className={`t-body ${styles.paragraph}`}>{PRIVACY.exampleLead}</p>
          </div>
          <ul className={styles.factLabels}>
            {eagergo.privacyFacts.map((fact) => (
              <li key={fact.label} className={`t-body ${styles.factLabel}`}>
                <Icon name="check" size="sm" className={styles.certifyIcon} />
                <span>{fact.label}</span>
              </li>
            ))}
          </ul>
          <p>
            <TextLink as={Link} to={PRIVACY.exampleHref}>
              {PRIVACY.exampleLinkLabel}
            </TextLink>
          </p>
        </Container>
      </Section>

      {/* 7 — WHAT THE BADGE DOES NOT MEAN (clause 06) */}
      <Section
        spacing="lg"
        id={HWB_IDS.limits}
        aria-labelledby="hwb-limits-heading"
        className={styles.anchored}
      >
        <Container width="wide">
          <ClauseHead
            clause={LIMITS.clause}
            eyebrow={LIMITS.eyebrow}
            heading={LIMITS.heading}
            headingId="hwb-limits-heading"
          />
          <p className={`t-body-lg ${styles.summary}`}>{LIMITS.summary}</p>
          <div className={styles.prose}>
            <p className={`t-body ${styles.paragraph}`}>{HOW_WE_BUILD.notMeans}</p>
          </div>
          <div className={styles.yet}>
            <h3 className={`t-h3 ${styles.yetHeading}`}>{LIMITS.yetHeading}</h3>
            <p className={`t-body ${styles.paragraph}`}>{LIMITS.yetIntro}</p>
            <ul className={styles.yetList}>
              {LIMITS.items.map((item) => (
                <li key={item} className={`t-body ${styles.yetItem}`}>
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </Container>
      </Section>

      {/* 8 — CLOSING BLOCK: the onward routes, in audience order (HWB-25) */}
      <Section
        spacing="lg"
        surface="secondary"
        id={HWB_IDS.onward}
        aria-labelledby="hwb-onward-heading"
        className={styles.anchored}
      >
        <Container width="wide">
          <div className={styles.clauseHead}>
            <SectionEyebrow>{ONWARD.eyebrow}</SectionEyebrow>
            <h2 id="hwb-onward-heading" className={`t-h2 ${styles.clauseHeading}`}>
              {ONWARD.heading}
            </h2>
          </div>
          <div className={styles.routes}>
            {ONWARD.routes.map((route) => (
              <div key={route.heading} className={styles.route}>
                <h3 className={`t-h4 ${styles.routeHeading}`}>{route.heading}</h3>
                <p className={`t-body ${styles.routeBody}`}>{route.body}</p>
                <p>
                  <TextLink as={Link} to={route.href}>
                    {route.linkLabel}
                  </TextLink>
                </p>
              </div>
            ))}
          </div>
        </Container>
      </Section>

      {/* COLOPHON — version, change log, maintenance rule */}
      <Container width="wide">
        <section aria-label="Version and change log" className={styles.colophon}>
          <p className={`t-mono ${styles.colophonLine}`}>{COLOPHON.versionLine}</p>
          <ul className={styles.changeLog}>
            {COLOPHON.changes.map((change) => (
              <li key={change.version} className={`t-mono ${styles.changeRow}`}>
                <span>{change.version}</span>
                <span>{change.date}</span>
                <span>{change.note}</span>
              </li>
            ))}
          </ul>
          <p className={`t-body-sm ${styles.maintenance}`}>{COLOPHON.maintenance}</p>
        </section>
      </Container>
    </>
  );
}
