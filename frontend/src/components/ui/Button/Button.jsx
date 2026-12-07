import styles from './Button.module.css';

const VARIANTS = {
  primary: styles.primary,
  secondary: styles.secondary,
  ghost: styles.ghost,
  destructive: styles.destructive,
  text: styles.text,
  icon: styles.icon,
};

const SIZES = {
  compact: styles.compact,
  standard: styles.standard,
  large: styles.large,
};

/**
 * Button — the canonical action control.
 *
 * Doc 08 section 34: native button semantics, anchor behaviour when the
 * control navigates, disabled, loading, focus-visible, accessible name,
 * icon + text. A <div> is never rendered as a button.
 *
 * Doc 08 section 35: use Button for actions and TextLink for navigation. The
 * `href` escape hatch exists for the button-styled call to action that really
 * does navigate (a hero CTA), and it renders a real <a>.
 *
 * `external` (Proposal 4) marks a navigating Button whose target leaves the
 * site — a product's own home, for example. It mirrors TextLink's external
 * semantics exactly: a plain anchor (never a router Link), target="_blank",
 * rel="noopener noreferrer", and the visually-hidden "(opens in a new tab)"
 * suffix, so the new-tab behaviour is announced rather than silently
 * applied. An unavailable external Button drops its href like any other
 * navigating Button, and the target and rel go with it.
 *
 * Loading uses aria-disabled rather than the disabled attribute so the control
 * keeps its accessible name and stays reachable by screen readers while it is
 * busy; clicks are suppressed in the handler.
 */
export default function Button({
  variant = 'primary',
  size = 'standard',
  type = 'button',
  loading = false,
  disabled = false,
  href,
  external = false,
  as: LinkComponent,
  iconOnly = false,
  'aria-label': ariaLabel,
  className = '',
  children,
  onClick,
  ...rest
}) {
  const classes = [
    styles.button,
    't-button',
    VARIANTS[variant] ?? VARIANTS.primary,
    SIZES[size] ?? SIZES.standard,
    className,
  ]
    .filter(Boolean)
    .join(' ');

  const spinner = loading ? <span className={styles.spinner} aria-hidden="true" /> : null;
  const busy = loading || undefined;

  if (href) {
    // A navigating control is an anchor. When it is unavailable it must not
    // remain a working link, so the href is dropped and the role is kept.
    const unavailable = disabled || loading;

    /*
     * A3 integration: `as` accepts a router Link component so an in-app
     * button-styled CTA performs client-side navigation instead of a full page
     * reload. This mirrors the `as` prop TextLink already exposes.
     *
     * A router Link takes `to`, not `href`, and must never render while
     * unavailable — a disabled Link would still navigate on click. So an
     * unavailable control always falls back to the plain anchor branch below,
     * which drops the href entirely. An external target is never a router
     * Link either: it leaves the application, so it takes the plain anchor
     * branch and its new-tab handling.
     */
    if (LinkComponent && !unavailable && !external) {
      return (
        <LinkComponent
          className={classes}
          to={href}
          aria-busy={busy}
          aria-label={ariaLabel}
          onClick={onClick}
          {...rest}
        >
          {spinner}
          {children}
        </LinkComponent>
      );
    }

    return (
      <a
        className={classes}
        href={unavailable ? undefined : href}
        target={external && !unavailable ? '_blank' : undefined}
        rel={external && !unavailable ? 'noopener noreferrer' : undefined}
        role={unavailable ? 'link' : undefined}
        aria-disabled={unavailable || undefined}
        aria-busy={busy}
        aria-label={ariaLabel}
        onClick={(event) => {
          if (unavailable) {
            event.preventDefault();
            return;
          }
          onClick?.(event);
        }}
        {...rest}
      >
        {spinner}
        {children}
        {external ? <span className="visually-hidden"> (opens in a new tab)</span> : null}
      </a>
    );
  }

  return (
    <button
      type={type}
      className={classes}
      disabled={disabled}
      aria-disabled={loading || undefined}
      aria-busy={busy}
      aria-label={ariaLabel}
      onClick={(event) => {
        if (loading) {
          event.preventDefault();
          return;
        }
        onClick?.(event);
      }}
      {...rest}
    >
      {spinner}
      {children}
    </button>
  );
}
