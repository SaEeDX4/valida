import styles from './PrivacyFacts.module.css';

/**
 * PrivacyFacts — the "Data & security summary" rows (Proposal 4).
 *
 * The mandatory block of the product template (UX-10): stacked fact rows
 * — a fixed-vocabulary label and its statement — never a table, so the
 * rows reflow to a single column on a phone without horizontal
 * scrolling (UX-33). The vocabulary is fixed (Collects / Where it is
 * processed / How it is protected / Payments / Your control / What we
 * never do) and the position is fixed, so a visitor who learns the
 * block on one product can scan it on the next in seconds — the Apple
 * label pattern the products research adopted.
 */
export default function PrivacyFacts({ facts }) {
  return (
    <dl className={styles.facts}>
      {facts.map((fact) => (
        <div key={fact.label} className={styles.row}>
          <dt className={styles.label}>{fact.label}</dt>
          <dd className={`t-body ${styles.statement}`}>{fact.statement}</dd>
        </div>
      ))}
    </dl>
  );
}
