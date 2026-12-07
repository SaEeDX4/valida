import styles from './StatusChip.module.css';

const TONES = {
  success: styles.success,
  info: styles.info,
  warning: styles.warning,
  error: styles.error,
  neutral: styles.neutral,
};

/**
 * StatusChip — the shared status label (Proposal 4).
 *
 * A product's lifecycle state — Live, In development, Retired — has to be
 * labelled identically wherever it appears (the Products index and the
 * product detail hero are two consumers from the first day), and the label
 * has to be honest: a state word in text, never colour alone. The tone
 * vocabulary is the one the design tokens already define for status (the
 * `--color-*-soft` / `--color-*-border` pairs the token file reserves for
 * status badges); the metrics mirror the admin badge recipe so the two
 * surfaces read as one system.
 *
 * The admin's own badges stay admin-only (docs/design/
 * ADMIN_DESIGN_SYSTEM_EXTENSIONS.md): they name recruitment workflow
 * states, not public lifecycle states, and the public site never imports
 * admin components. This chip is the public, shared counterpart.
 */
export default function StatusChip({ tone = 'neutral', className = '', children, ...rest }) {
  const classes = [styles.chip, TONES[tone] ?? TONES.neutral, className].filter(Boolean).join(' ');

  return (
    <span className={classes} {...rest}>
      {children}
    </span>
  );
}
