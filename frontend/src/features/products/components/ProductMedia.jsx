import Surface from '../../../components/ui/Surface/Surface.jsx';
import styles from './ProductMedia.module.css';

/**
 * ProductMedia — the framed product visual (Proposal 4).
 *
 * One frame for both Products pages: a token-bordered Surface holding
 * the product's visual, with a plain caption stating what the visual
 * shows. The frame is wired for a real screenshot of the live product
 * (`media.screenshot`): when a product record carries one, it renders
 * here in a fixed aspect-ratio box so layout never shifts, lazy-loaded
 * below the fold.
 *
 * Eagergo publishes no screenshot asset today, so at launch the frame
 * renders the module panel instead: the product's real mark and the
 * names of its eight modules — real, verifiable content in the site's
 * indexed-list grammar, never a fabricated screenshot, a mock-up or a
 * stock image (the claim-control rule for product visuals).
 */
export default function ProductMedia({ media }) {
  return (
    <figure className={styles.figure}>
      <Surface level="raised" padding="none" className={styles.frame}>
        {media.screenshot ? (
          <img
            className={styles.screenshot}
            src={media.screenshot.src}
            srcSet={media.screenshot.srcSet}
            sizes={media.screenshot.sizes}
            width={media.screenshot.width}
            height={media.screenshot.height}
            alt={media.alt}
            loading="lazy"
            decoding="async"
          />
        ) : (
          <div className={styles.panel}>
            <img
              className={styles.mark}
              src={media.mark}
              alt={media.markAlt}
              width="512"
              height="512"
              loading="lazy"
              decoding="async"
            />
            <p className={`t-h3 ${styles.panelHeading}`}>{media.panelHeading}</p>
            <ul className={styles.modules}>
              {media.modules.map((name, index) => (
                <li key={name} className={styles.module}>
                  <span className={`t-mono ${styles.moduleIndex}`} aria-hidden="true">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <span className="t-body">{name}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Surface>
      <figcaption className={`t-caption ${styles.caption}`}>{media.caption}</figcaption>
    </figure>
  );
}
