import { Link } from 'react-router';
import { SectionEyebrow } from '../../../components/layout/Section/Section.jsx';
import Button from '../../../components/ui/Button/Button.jsx';
import StatusChip from '../../../components/ui/StatusChip/StatusChip.jsx';
import { productRoute } from '../../../routes/paths.js';
import { PRODUCT_GROUPS, PRODUCTS_INDEX } from '../../../pages/ProductsPage.content.js';
import ProductBadge from './ProductBadge.jsx';
import ProductMedia from './ProductMedia.jsx';
import styles from './ProductFeature.module.css';

/**
 * ProductFeature — the Products index feature block (Proposal 4,
 * Direction A).
 *
 * The single live product presented as a feature, not a catalogue row:
 * group eyebrow, name with its lifecycle chip, lead, what it does, the
 * badge and the product's one trust sentence — then one action, to the
 * product's page on this site. The block never links off-domain
 * (UX-06, UX-15): the only outbound link on the site lives on the
 * product detail page. Data-driven from the product record, so a future
 * security product takes this slot when it ships (the precedence rule)
 * and Eagergo steps down to a standard row.
 */
export default function ProductFeature({ product }) {
  return (
    <div className={styles.feature}>
      <div className={styles.copy}>
        <SectionEyebrow>{PRODUCT_GROUPS[product.group]}</SectionEyebrow>
        <div className={styles.nameRow}>
          <h2 className={`t-h2 ${styles.name}`}>{product.name}</h2>
          <StatusChip tone={product.statusTone}>{product.statusLabel}</StatusChip>
        </div>
        <p className={`t-body-lg ${styles.lead}`}>{product.lead}</p>
        <p className={`t-body ${styles.intro}`}>{product.featureIntro}</p>
        <p className={`t-body-sm ${styles.trust}`}>{product.trustLine}</p>
        <div className={styles.actions}>
          <Button as={Link} href={productRoute(product.slug)} variant="primary" size="large">
            {PRODUCTS_INDEX.featureCta}
          </Button>
          {product.badge ? <ProductBadge /> : null}
        </div>
      </div>
      <ProductMedia media={product.media} />
    </div>
  );
}
