import styles from '../TextInput/TextInput.module.css';

/**
 * Single-choice dropdown.
 *
 * Doc 08 section 91 — native HTML first. This is a thin styled wrapper around
 * <select>; it forwards every native attribute (value, onChange, disabled)
 * so callers keep full native behaviour, including the browser's own
 * dropdown UI (which follows the page's `color-scheme`).
 *
 * Shares TextInput's stylesheet deliberately: Doc 03 section 117 requires a
 * new component to reuse an existing visual primitive rather than invent a
 * second border, radius or focus treatment. Before this component existed,
 * the admin console styled its own `.select` in admin.module.css and the
 * Apply screening questions styled another — three copies of one control
 * (Proposal 2 / D-03 convergence).
 *
 * `invalid` is supplied by Field and only drives the border treatment; the
 * accessible error wiring lives in Field. Unlike a raw <select>, this
 * wrapper consumes `invalid` instead of leaking it to the DOM.
 */
export default function Select({ invalid = false, className = '', children, ...rest }) {
  const classes = [styles.input, invalid ? styles.invalid : '', className]
    .filter(Boolean)
    .join(' ');
  return (
    <select className={classes} {...rest}>
      {children}
    </select>
  );
}
