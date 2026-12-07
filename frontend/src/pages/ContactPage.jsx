import { Link } from 'react-router';
import Container from '../components/layout/Container/Container.jsx';
import Section from '../components/layout/Section/Section.jsx';
import Prose, { ProseSection } from '../components/content/Prose/Prose.jsx';
import TextLink from '../components/ui/TextLink/TextLink.jsx';
import PageMeta from '../components/seo/PageMeta.jsx';
import { STATIC_HEADS } from '../seo/routeHeads.js';
import { ROUTES } from '../routes/paths.js';
import {
  COMPANY_ADDRESS_HEADING,
  COMPANY_ADDRESS_LINES,
  CONTACT_EMAIL,
  CONTACT_HEADING,
  GENERAL_ENQUIRIES,
  GENERAL_ENQUIRIES_EMAIL,
  GENERAL_ENQUIRIES_ID,
  RECRUITMENT,
} from './ContactPage.content.js';
import styles from './LegalDocument.module.css';

/**
 * Contact — Proposal 1 (P-03), owner approval 2026-12-02.
 *
 * Two clearly separated routes, in the order the site's calls to action
 * send people here:
 *
 *   General Enquiries — the client route. It says what to write and
 *     publishes the general enquiries mailbox, labelled as what it is;
 *     there is no form, and the company address remains a route below.
 *   Recruitment — the careers mailbox, labelled as what it is, with the
 *     Careers page one link away.
 *   Company Address — the registered address, exactly as approved (A-4).
 *
 * The sections are deliberately not merged: before this restructure every
 * enquiry, client or candidate, was directed at the recruitment mailbox.
 */
export default function ContactPage() {
  return (
    <>
      <PageMeta {...STATIC_HEADS.CONTACT} />
      <Section spacing="lg">
        <Container width="standard">
          <Prose>
            <h1 className={`t-h1 ${styles.heading}`}>{CONTACT_HEADING}</h1>

            <ProseSection title={GENERAL_ENQUIRIES.heading} id={GENERAL_ENQUIRIES_ID}>
              <p className="t-body">{GENERAL_ENQUIRIES.intro}</p>
              <p className="t-body">{GENERAL_ENQUIRIES.mailboxIntro}</p>
              <p className="t-body">
                <TextLink href={`mailto:${GENERAL_ENQUIRIES_EMAIL}`}>{GENERAL_ENQUIRIES_EMAIL}</TextLink>
              </p>
              <p className="t-body">{GENERAL_ENQUIRIES.note}</p>
            </ProseSection>

            <ProseSection title={RECRUITMENT.heading}>
              <p className="t-body">{RECRUITMENT.intro}</p>
              <p className="t-body">
                <TextLink href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</TextLink>
              </p>
              <p className="t-body">{RECRUITMENT.note}</p>
              <p className="t-body">
                {RECRUITMENT.careersPrompt}{' '}
                <TextLink as={Link} to={ROUTES.CAREERS}>
                  {RECRUITMENT.careersLinkLabel}
                </TextLink>
              </p>
            </ProseSection>

            <ProseSection title={COMPANY_ADDRESS_HEADING}>
              <address className={`t-body ${styles.address}`}>
                {COMPANY_ADDRESS_LINES.map((line) => (
                  <span key={line}>{line}</span>
                ))}
              </address>
            </ProseSection>
          </Prose>
        </Container>
      </Section>
    </>
  );
}
