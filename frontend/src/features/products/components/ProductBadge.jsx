import { Link } from 'react-router';
import Icon from '../../../components/ui/Icon/Icon.jsx';
import { BADGE_EXPLAINER_PATH } from '../../../pages/ProductsPage.content.js';
import styles from './ProductBadge.module.css';

/**
 * The "Built by Valida" badge — Proposal 4.
 *
 * A textual lineage mark, not a logo lockup (the products research,
 * after Proton's "Built by the team who made Proton Mail"): a mono-caps
 * text label with the shield glyph, in the product's own colours never —
 * the mark borrows Valida's voice at sentence strength, and product
 * names are never compounded with Valida's.
 *
 * Every instance is a link to the badge explainer on the Products index
 * (UX-17): what the badge certifies, who signs it off, and what it does
 * not mean. A badge that links nowhere fails the products tests. The
 * badge is text, never colour or icon alone (UX-27), and in-development
 * products never carry it (UX-19) — it is earned at launch sign-off.
 */
export default function ProductBadge({ className = '' }) {
  const classes = [styles.badge, className].filter(Boolean).join(' ');

  return (
    <Link className={classes} to={BADGE_EXPLAINER_PATH}>
      <Icon name="shieldCheck" size="sm" className={styles.glyph} />
      <span>Built by Valida</span>
    </Link>
  );
}
