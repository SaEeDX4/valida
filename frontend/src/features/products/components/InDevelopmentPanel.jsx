import { Link } from 'react-router';
import { SectionEyebrow } from '../../../components/layout/Section/Section.jsx';
import Surface from '../../../components/ui/Surface/Surface.jsx';
import TextLink from '../../../components/ui/TextLink/TextLink.jsx';
import { ROUTES } from '../../../routes/paths.js';
import { SECURITY_PRODUCTS_PANEL } from '../../../pages/ProductsPage.content.js';
import styles from './InDevelopmentPanel.module.css';

/**
 * InDevelopmentPanel — the security group's launch state (Proposal 4).
 *
 * Deliberately a single panel, not a card grid: the future security
 * products have no names, features or dates today, so there is nothing
 * truthful to put in a card. The panel states the state, carries no
 * badge (UX-19) and offers exactly one action — the bridge to Services,
 * where the same expertise is available today.
 */
export default function InDevelopmentPanel() {
  return (
    <Surface level="raised" className={styles.panel}>
      <SectionEyebrow>{SECURITY_PRODUCTS_PANEL.eyebrow}</SectionEyebrow>
      <h2 className={`t-h2 ${styles.heading}`}>{SECURITY_PRODUCTS_PANEL.heading}</h2>
      <p className={`t-body-lg ${styles.body}`}>{SECURITY_PRODUCTS_PANEL.body}</p>
      <div>
        <TextLink as={Link} to={ROUTES.SERVICES}>
          {SECURITY_PRODUCTS_PANEL.linkLabel}
        </TextLink>
      </div>
    </Surface>
  );
}
