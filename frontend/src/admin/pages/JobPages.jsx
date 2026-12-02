import { forwardRef, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import Alert from '../../components/ui/Alert/Alert.jsx';
import Button from '../../components/ui/Button/Button.jsx';
import EmptyState from '../../components/ui/EmptyState/EmptyState.jsx';
import Field from '../../components/ui/Field/Field.jsx';
import Icon from '../../components/ui/Icon/Icon.jsx';
import Select from '../../components/ui/Select/Select.jsx';
import TextArea from '../../components/ui/TextArea/TextArea.jsx';
import TextInput from '../../components/ui/TextInput/TextInput.jsx';
import { adminApi } from '../api/adminClient.js';
import { useAdminSession } from '../AdminSession.jsx';
import { Badge, ConfirmDialog, ErrorAlert, JobStatusBadge, Loading, PageHeader, formatDateTime } from '../components.jsx';
import { useAdminResource, useSessionGuard } from '../useAdminResource.js';
import styles from '../admin.module.css';

/**
 * E3 — Job management (Doc 12 s12-41, s144-148). The server applies every
 * rule (provisioning path); these screens collect input and explain outcomes.
 */

const ARRANGEMENTS = { FULLY_REMOTE: 'Fully remote', HYBRID: 'Hybrid', ON_SITE: 'On site' };
const EMPLOYMENT = { FULL_TIME: 'Full time', PART_TIME: 'Part time', FULL_TIME_OR_PART_TIME: 'Full time or part time', FIXED_TERM: 'Fixed term', CONTRACT: 'Contract', TEMPORARY: 'Temporary', INTERNSHIP: 'Internship', OTHER: 'Other' };
/** The currencies the API accepts (backend/src/modules/jobs/money.js). */
const CURRENCIES = ['CAD', 'EUR'];
const UNITS = { HOUR: 'per hour', MONTH: 'per month', YEAR: 'per year' };
const QUESTION_TYPES = { YES_NO: 'Yes / no', SHORT_TEXT: 'Short text', LONG_TEXT: 'Long text', SINGLE_SELECT: 'Single choice' };

const ACTION_COPY = {
  publish: { label: 'Publish', title: 'Publish this Job?', body: 'It becomes visible on the Careers page and accepts applications (when recruitment is open on this site).', destructive: false },
  reopen: { label: 'Reopen', title: 'Reopen this Job?', body: 'It accepts applications again. Its first publication date is kept.', destructive: false },
  close: { label: 'Close', title: 'Close this Job?', body: 'It stops accepting applications immediately. Candidates with the form open will be told it closed.', destructive: true },
  archive: { label: 'Archive', title: 'Archive this Job?', body: 'It disappears from the public site. Its applications stay available here. This cannot be undone.', destructive: true },
};

export function JobsPage() {
  const session = useAdminSession();
  const [status, setStatus] = useState('');
  const { data, error, loading } = useAdminResource(`/admin/jobs${status ? `?status=${status}` : ''}`);
  return (
    <>
      <PageHeader
        eyebrow="Recruitment"
        title="Jobs"
        lead="Create roles as drafts, preview them, then publish. Closing or archiving never deletes applications."
        actions={session.can('jobs:create') ? <Button href="/admin/jobs/new" as={Link}>New Job</Button> : null}
      />
      <div className={styles.toolbar}>
        <Field label="Status">
          {(props) => (
            <Select {...props} value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">All</option>
              <option value="DRAFT">Draft</option>
              <option value="PUBLISHED">Published</option>
              <option value="CLOSED">Closed</option>
              <option value="ARCHIVED">Archived</option>
            </Select>
          )}
        </Field>
      </div>
      <ErrorAlert error={error} title="Jobs could not be loaded" />
      {loading ? <Loading /> : null}
      {data && data.items.length === 0 ? (
        <EmptyState
          title="No Jobs yet."
          action={
            session.can('jobs:create') ? (
              <Button href="/admin/jobs/new" as={Link}>
                New Job
              </Button>
            ) : undefined
          }
        />
      ) : null}
      {data && data.items.length > 0 ? (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col">Title</th>
                <th scope="col">Status</th>
                <th scope="col">Location</th>
                <th scope="col">Closes</th>
                <th scope="col">Applications</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((job) => (
                <tr key={job.id}>
                  <td>
                    <Link className={styles.rowLink} to={`/admin/jobs/${job.id}`}>
                      {job.title}
                    </Link>
                    <span className={styles.timelineMeta}>/{job.slug}</span>
                  </td>
                  <td>
                    <JobStatusBadge status={job.status} /> {job.status === 'PUBLISHED' && !job.accepting ? <span className={styles.timelineMeta}>Not accepting</span> : null}
                  </td>
                  <td>{job.location ?? '—'}</td>
                  <td>{job.closesAt ? formatDateTime(job.closesAt) : '—'}</td>
                  <td>
                    <Link to={`/admin/applications?jobId=${job.id}`}>{job.applicationCount}</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </>
  );
}

function money(content) {
  const c = content.compensation;
  if (!c?.currency || c.amountMinor === null) return '—';
  return `${c.currency} ${(c.amountMinor / 100).toFixed(2)} ${UNITS[c.unit] ?? ''}${c.gross === true ? ' (gross)' : c.gross === false ? ' (net)' : ''}`;
}

export function JobViewPage() {
  const { jobId } = useParams();
  const session = useAdminSession();
  const guard = useSessionGuard();
  const { data, error, loading, reload } = useAdminResource(`/admin/jobs/${jobId}`);
  const [action, setAction] = useState(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState(null);
  const [preview, setPreview] = useState(null);

  const run = async () => {
    setBusy(true);
    setActionError(null);
    try {
      await adminApi.post(`/admin/jobs/${jobId}/${action}`);
      setAction(null);
      reload();
    } catch (failure) {
      if (!guard(failure)) setActionError(failure);
      setAction(null);
    } finally {
      setBusy(false);
    }
  };
  const loadPreview = async () => {
    setActionError(null);
    try {
      setPreview((await adminApi.get(`/admin/jobs/${jobId}/preview`)).preview);
    } catch (failure) {
      if (!guard(failure)) setActionError(failure);
    }
  };

  if (loading) return <Loading />;
  if (error) return <ErrorAlert error={error} title="This Job could not be loaded" />;
  if (!data) return null;
  const { job, publishProblems, allowedActions } = data;
  const content = job.content;
  return (
    <>
      <PageHeader
        eyebrow={<Link to="/admin/jobs">Jobs</Link>}
        title={job.title}
        lead={`/careers/${job.slug}`}
        actions={
          <>
            <JobStatusBadge status={job.status} />
            {session.can('jobs:update') && job.status !== 'ARCHIVED' ? (
              <Button variant="secondary" href={`/admin/jobs/${job.id}/edit`} as={Link}>
                Edit
              </Button>
            ) : null}
            <Button variant="secondary" onClick={loadPreview}>
              Preview
            </Button>
            {allowedActions.map((name) => (
              <Button key={name} variant={ACTION_COPY[name].destructive ? 'destructive' : 'primary'} onClick={() => setAction(name)}>
                {ACTION_COPY[name].label}
              </Button>
            ))}
          </>
        }
      />
      <ErrorAlert error={actionError} title="The change was not made" />
      {actionError?.fieldErrors?.length ? (
        <ul>
          {actionError.fieldErrors.map((f) => (
            <li key={f.code + f.message}>{f.message}</li>
          ))}
        </ul>
      ) : null}
      {job.status === 'DRAFT' && publishProblems.length > 0 ? (
        <Alert tone="warning" title="Not ready to publish">
          Still needed: {publishProblems.join(', ')}.
        </Alert>
      ) : null}
      <div className={styles.grid2}>
        <section className={styles.panel} aria-labelledby="job-content">
          <h2 id="job-content" className={styles.sectionTitle}>
            Role
          </h2>
          <dl className={styles.facts}>
            <dt>Location</dt>
            <dd>{content.location.displayName ?? '—'}</dd>
            <dt>Arrangement</dt>
            <dd>{ARRANGEMENTS[content.workArrangement] ?? '—'}</dd>
            <dt>Employment</dt>
            <dd>{EMPLOYMENT[content.employmentType] ?? '—'}</dd>
            <dt>Schedule</dt>
            <dd>
              {content.schedule ?? '—'}
              {content.weeklyHours ? ` · ${content.weeklyHours} h/week` : ''}
            </dd>
            <dt>Pay</dt>
            <dd>{money(content)}</dd>
            <dt>Closes</dt>
            <dd>{content.closesAt ? formatDateTime(content.closesAt) : 'No closing date'}</dd>
          </dl>
          <h3 className={styles.sectionTitle}>Description</h3>
          <p className={styles.prewrap}>{content.description || '—'}</p>
          {[
            ['Responsibilities', content.responsibilities],
            ['Requirements', content.requirements],
            ['Preferred qualifications', content.preferredQualifications],
          ].map(([label, items]) => (
            <div key={label}>
              <h3 className={styles.sectionTitle}>{label}</h3>
              {items.length ? (
                <ul>
                  {items.map((item, index) => (
                    <li key={index}>{item}</li>
                  ))}
                </ul>
              ) : (
                <p className={styles.muted}>None.</p>
              )}
            </div>
          ))}
        </section>
        <section className={styles.panel} aria-labelledby="job-meta">
          <h2 id="job-meta" className={styles.sectionTitle}>
            Publication
          </h2>
          <dl className={styles.facts}>
            <dt>Status</dt>
            <dd>
              <JobStatusBadge status={job.status} />
            </dd>
            <dt>Accepting now</dt>
            <dd>{job.accepting ? 'Yes' : 'No'}</dd>
            <dt>First published</dt>
            <dd>{formatDateTime(job.publishedAt)}</dd>
            <dt>Applications</dt>
            <dd>
              <Link to={`/admin/applications?jobId=${job.id}`}>{job.applicationCount}</Link>
            </dd>
            <dt>Screening questions</dt>
            <dd>{content.applicationConfig.screeningQuestions.length}</dd>
          </dl>
        </section>
      </div>
      {preview ? (
        <section className={styles.panel} aria-labelledby="job-preview">
          <h2 id="job-preview" className={styles.sectionTitle}>
            Preview — as candidates would see it
          </h2>
          <p className={styles.title}>{preview.title}</p>
          <p className={styles.lead}>{preview.location}</p>
          <p className={styles.prewrap}>{preview.description}</p>
        </section>
      ) : null}
      <ConfirmDialog
        open={Boolean(action)}
        title={action ? ACTION_COPY[action].title : ''}
        body={action ? ACTION_COPY[action].body : ''}
        confirmLabel={action ? ACTION_COPY[action].label : ''}
        destructive={action ? ACTION_COPY[action].destructive : false}
        busy={busy}
        onConfirm={run}
        onCancel={() => setAction(null)}
      />
    </>
  );
}

/* ---------------------------------------------------------------- editor -- */

const EMPTY = {
  slug: '',
  title: '',
  internalOccupationalReference: '',
  location: { displayName: '', countryCode: 'CA', regionCode: '', locality: '', streetAddress: '', postalCode: '' },
  workArrangement: 'FULLY_REMOTE',
  eligibleWorkCountries: '',
  employmentType: 'PART_TIME',
  schedule: '',
  weeklyHours: '',
  compensation: { currency: 'EUR', amount: '', unit: 'HOUR', gross: null },
  description: '',
  responsibilities: [''],
  requirements: [''],
  preferredQualifications: [],
  applicationConfig: { phone: { enabled: true, required: false }, message: { enabled: true, required: false, maxLength: 2000 }, screeningQuestions: [] },
  closesAt: '',
};

function fromContent(content, slug) {
  const toLocal = (iso) => (iso ? new Date(new Date(iso).getTime() - new Date(iso).getTimezoneOffset() * 60_000).toISOString().slice(0, 16) : '');
  return {
    slug,
    title: content.title ?? '',
    internalOccupationalReference: content.internalOccupationalReference ?? '',
    location: { displayName: content.location.displayName ?? '', countryCode: content.location.countryCode ?? '', regionCode: content.location.regionCode ?? '', locality: content.location.locality ?? '', streetAddress: content.location.streetAddress ?? '', postalCode: content.location.postalCode ?? '' },
    workArrangement: content.workArrangement ?? '',
    eligibleWorkCountries: (content.eligibleWorkCountries ?? []).join(', '),
    employmentType: content.employmentType ?? '',
    schedule: content.schedule ?? '',
    weeklyHours: content.weeklyHours ?? '',
    compensation: { currency: content.compensation.currency ?? 'EUR', amount: content.compensation.amountMinor === null ? '' : (content.compensation.amountMinor / 100).toFixed(2), unit: content.compensation.unit ?? 'HOUR', gross: content.compensation.gross ?? null },
    description: content.description ?? '',
    responsibilities: content.responsibilities.length ? content.responsibilities : [''],
    requirements: content.requirements.length ? content.requirements : [''],
    preferredQualifications: content.preferredQualifications,
    applicationConfig: content.applicationConfig,
    closesAt: toLocal(content.closesAt),
  };
}

const orNull = (value) => (typeof value === 'string' && value.trim() === '' ? null : typeof value === 'string' ? value.trim() : value);

function toDefinition(form) {
  const amount = form.compensation.amount === '' ? null : Math.round(Number(form.compensation.amount) * 100);
  const countries = form.eligibleWorkCountries.split(',').map((c) => c.trim().toUpperCase()).filter(Boolean);
  return {
    slug: form.slug.trim(),
    title: form.title.trim(),
    internalOccupationalReference: orNull(form.internalOccupationalReference),
    location: { displayName: orNull(form.location.displayName), countryCode: orNull(form.location.countryCode?.toUpperCase()), regionCode: orNull(form.location.regionCode), locality: orNull(form.location.locality), streetAddress: orNull(form.location.streetAddress), postalCode: orNull(form.location.postalCode) },
    workArrangement: form.workArrangement || null,
    eligibleWorkCountries: countries,
    employmentType: form.employmentType || null,
    schedule: orNull(form.schedule),
    weeklyHours: form.weeklyHours === '' ? null : Number(form.weeklyHours),
    compensation: { currency: form.compensation.currency || null, amountMinor: Number.isFinite(amount) ? amount : null, unit: form.compensation.unit || null, gross: form.compensation.gross },
    description: form.description.trim(),
    responsibilities: form.responsibilities.map((s) => s.trim()).filter(Boolean),
    requirements: form.requirements.map((s) => s.trim()).filter(Boolean),
    preferredQualifications: form.preferredQualifications.map((s) => s.trim()).filter(Boolean),
    applicationConfig: {
      resumeRequired: true,
      phone: form.applicationConfig.phone,
      message: { ...form.applicationConfig.message, maxLength: Number(form.applicationConfig.message.maxLength) || 5000 },
      screeningQuestions: form.applicationConfig.screeningQuestions.map((q) => ({
        ...(q.questionId ? { questionId: q.questionId } : {}),
        type: q.type,
        prompt: q.prompt.trim(),
        required: Boolean(q.required),
        options: q.type === 'SINGLE_SELECT' ? q.options.filter((o) => o.label.trim()).map((o) => ({ ...(o.optionId ? { optionId: o.optionId } : {}), label: o.label.trim() })) : [],
      })),
    },
    closesAt: form.closesAt ? new Date(form.closesAt).toISOString() : null,
  };
}

function ListEditor({ label, items, onChange, description, idPrefix, section }) {
  const body = (
    <>
      {description ? <p className={styles.lead}>{description}</p> : null}
      {items.map((item, index) => (
        <div key={index} className={styles.listEditorItem}>
          <Field label={`${label} ${index + 1}`} id={idPrefix ? `${idPrefix}-${index}` : undefined}>
            {(props) => <TextInput {...props} value={item} onChange={(e) => onChange(items.map((v, i) => (i === index ? e.target.value : v)))} />}
          </Field>
          <Button variant="ghost" size="compact" aria-label={`Remove ${label.toLowerCase()} ${index + 1}`} onClick={() => onChange(items.filter((_, i) => i !== index))}>
            Remove
          </Button>
        </div>
      ))}
      <Button variant="secondary" size="compact" onClick={() => onChange([...items, ''])}>
        Add {label.toLowerCase().replace(/s$/, '')}
      </Button>
    </>
  );
  if (section) {
    return (
      <EditorSection sectionId={section.sectionId} title={label} errorCount={section.errorCount} collapsed={section.collapsed} onToggle={section.onToggle}>
        {body}
      </EditorSection>
    );
  }
  return (
    <fieldset className={styles.fieldset}>
      <legend className={styles.legend}>{label}</legend>
      <div className={styles.sectionBody}>{body}</div>
    </fieldset>
  );
}

/* ------------------------------------------- Job editor guidance (A-07) -- */

/**
 * Proposal 3 — the editor's sections, in form order. The section nav and
 * the collapsible fieldsets are both driven from this list, and a server
 * field error is attributed to a section so a failed save can surface it
 * even while its section is collapsed.
 */
const EDITOR_SECTIONS = [
  { id: 'identity', title: 'Role identity' },
  { id: 'employment', title: 'Employment details' },
  { id: 'compensation', title: 'Compensation' },
  { id: 'description', title: 'Role description' },
  { id: 'responsibilities', title: 'Responsibilities' },
  { id: 'requirements', title: 'Requirements' },
  { id: 'preferred', title: 'Preferred qualifications' },
  { id: 'application', title: 'Application form' },
  { id: 'publication', title: 'Publication' },
];

const sectionDomId = (sectionId) => `job-section-${sectionId}`;
const inPath = (field, base) => field === base || field.startsWith(`${base}.`);

/** The editor section a server field path belongs to (null: not a field). */
function sectionForField(field) {
  if (!field) return null;
  if (field === 'title' || field === 'slug' || field === 'internalOccupationalReference') return 'identity';
  if (inPath(field, 'location') || ['workArrangement', 'employmentType', 'eligibleWorkCountries', 'schedule', 'weeklyHours'].some((base) => inPath(field, base))) return 'employment';
  if (inPath(field, 'compensation')) return 'compensation';
  if (field === 'description') return 'description';
  if (inPath(field, 'responsibilities')) return 'responsibilities';
  if (inPath(field, 'requirements')) return 'requirements';
  if (inPath(field, 'preferredQualifications')) return 'preferred';
  if (inPath(field, 'applicationConfig')) return 'application';
  if (field === 'closesAt') return 'publication';
  return null;
}

const FIELD_CONTROL_IDS = {
  title: 'job-title',
  slug: 'job-slug',
  internalOccupationalReference: 'job-internal-reference',
  'location.displayName': 'job-location-display',
  'location.countryCode': 'job-location-country',
  'location.regionCode': 'job-location-region',
  'location.streetAddress': 'job-location-street',
  'location.locality': 'job-location-locality',
  'location.postalCode': 'job-location-postal',
  workArrangement: 'job-work-arrangement',
  employmentType: 'job-employment-type',
  eligibleWorkCountries: 'job-eligible-countries',
  schedule: 'job-schedule',
  weeklyHours: 'job-weekly-hours',
  'compensation.currency': 'job-compensation-currency',
  'compensation.amountMinor': 'job-compensation-amount',
  'compensation.unit': 'job-compensation-unit',
  'compensation.gross': 'job-compensation-gross',
  description: 'job-description',
  closesAt: 'job-closes-at',
};

/**
 * The id of the editor control a server field path is fixed in, or null
 * when the error is not about one control (a refusal code, a whole-object
 * complaint). Grouped paths land where the editor already surfaces them:
 * any `location.*` error is shown at the location field, any
 * `compensation.*` error at the amount field.
 */
function controlIdForField(field) {
  if (!field) return null;
  if (FIELD_CONTROL_IDS[field]) return FIELD_CONTROL_IDS[field];
  let match = /^responsibilities\.(\d+)$/.exec(field);
  if (match) return `job-responsibilities-${match[1]}`;
  match = /^requirements\.(\d+)$/.exec(field);
  if (match) return `job-requirements-${match[1]}`;
  match = /^preferredQualifications\.(\d+)$/.exec(field);
  if (match) return `job-preferred-${match[1]}`;
  match = /^applicationConfig\.screeningQuestions\.(\d+)\.options\.(\d+)(?:\.label)?$/.exec(field);
  if (match) return `job-question-${match[1]}-option-${match[2]}`;
  match = /^applicationConfig\.screeningQuestions\.(\d+)\.(prompt|type|required)$/.exec(field);
  if (match) return `job-question-${match[1]}-${match[2]}`;
  match = /^applicationConfig\.screeningQuestions\.(\d+)\.options$/.exec(field);
  if (match) return `job-question-${match[1]}-option-0`;
  match = /^applicationConfig\.screeningQuestions\.(\d+)$/.exec(field);
  if (match) return `job-question-${match[1]}-prompt`;
  if (inPath(field, 'location')) return 'job-location-display';
  if (inPath(field, 'compensation')) return 'job-compensation-amount';
  if (inPath(field, 'applicationConfig.phone')) return 'job-application-phone';
  if (inPath(field, 'applicationConfig.message')) return 'job-application-message';
  if (inPath(field, 'responsibilities')) return 'job-responsibilities-0';
  if (inPath(field, 'requirements')) return 'job-requirements-0';
  if (inPath(field, 'preferredQualifications')) return 'job-preferred-0';
  return null;
}

/**
 * One collapsible editor section: a fieldset whose legend carries the
 * disclosure toggle and, after a failed save, the count still to fix.
 * The body stays mounted while collapsed (hidden, not unmounted) so
 * aria-controls always resolves and summary links can find their field.
 */
function EditorSection({ sectionId, title, errorCount = 0, collapsed = false, onToggle, children }) {
  const bodyId = `${sectionDomId(sectionId)}-body`;
  return (
    <fieldset className={styles.fieldset} id={sectionDomId(sectionId)} tabIndex={-1}>
      <legend className={styles.legend}>
        <button type="button" className={styles.sectionToggle} aria-expanded={!collapsed} aria-controls={bodyId} onClick={onToggle}>
          <span>{title}</span>
          {errorCount > 0 ? <Badge tone="error">{errorCount} to check</Badge> : null}
          <Icon name="chevronDown" size="sm" className={collapsed ? styles.sectionToggleIcon : `${styles.sectionToggleIcon} ${styles.sectionToggleIconOpen}`} />
        </button>
      </legend>
      <div id={bodyId} className={styles.sectionBody} hidden={collapsed}>
        {children}
      </div>
    </fieldset>
  );
}

/**
 * The full field-error list at the top of the editor, porting the Apply
 * flow's ValidationSummary pattern (A-07; Proposal 3): the summary takes
 * focus after a failed save, and every entry that names a field links to
 * that field's control. Entries that are not fields (server refusal
 * codes) stay plain text; for a material-change refusal the link target
 * is the confirmation checkbox, the control that resolves it. QW-11's
 * second copy at the bottom of the form is retired: the Apply precedent
 * is a single summary, and the sticky save bar keeps the way back short.
 *
 * The Apply component itself is not imported: it is pinned inside the
 * A5 applications surface (src/pages/A5Hygiene.test.js), so the pattern
 * is ported onto the shared Alert and recorded as an admin extension in
 * docs/design/ADMIN_DESIGN_SYSTEM_EXTENSIONS.md.
 */
const EditorErrorSummary = forwardRef(function EditorErrorSummary({ error, onFollowLink }, ref) {
  if (!error?.fieldErrors?.length) return null;
  return (
    <div ref={ref} tabIndex={-1} className={styles.summary} data-testid="validation-summary" onClick={onFollowLink}>
      <Alert tone="error" title="Fields to check">
        <p>Fix the following, then save again.</p>
        <ul className={styles.summaryList}>
          {error.fieldErrors.map((f, i) => {
            const targetId = error.code === 'MATERIAL_CHANGE_CONFIRMATION_REQUIRED' ? 'job-material-confirmation' : controlIdForField(f.field);
            return (
              <li key={i}>
                {targetId ? (
                  <a href={`#${targetId}`} className={`t-body-sm ${styles.summaryLink}`}>
                    {f.field}: {f.message}
                  </a>
                ) : (
                  `${f.field}: ${f.message}`
                )}
              </li>
            );
          })}
        </ul>
      </Alert>
    </div>
  );
});

/**
 * Unsaved-changes guard (A-07; Proposal 3). While `dirty`:
 *  - tab close / refresh gets the browser's own beforeunload prompt;
 *  - in-app navigation is intercepted at link clicks and handed to
 *    `onIntercept(path)`, which asks the operator (the editor renders a
 *    ConfirmDialog). The app routes with BrowserRouter, which offers no
 *    blocking API — react-router's useBlocker requires a data router —
 *    so link clicks (shell nav, breadcrumbs, Cancel) are the
 *    interceptable surface; programmatic navigations and history
 *    back/forward cannot be blocked without migrating the router.
 */
function useUnsavedChangesGuard(dirty, onIntercept) {
  useEffect(() => {
    if (!dirty) return undefined;
    const handler = (event) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [dirty]);

  const interceptRef = useRef(onIntercept);
  useEffect(() => {
    interceptRef.current = onIntercept;
  }, [onIntercept]);
  useEffect(() => {
    if (!dirty) return undefined;
    const handler = (event) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = event.target instanceof Element ? event.target.closest('a[href]') : null;
      if (!anchor) return;
      const href = anchor.getAttribute('href');
      if (!href || href.startsWith('#')) return;
      if (anchor.target && anchor.target !== '_self') return;
      if (anchor.hasAttribute('download')) return;
      const url = new URL(href, window.location.href);
      if (url.origin !== window.location.origin) return;
      if (url.pathname === window.location.pathname && url.search === window.location.search) return;
      event.preventDefault();
      event.stopPropagation();
      interceptRef.current(`${url.pathname}${url.search}${url.hash}`);
    };
    document.addEventListener('click', handler, true);
    return () => document.removeEventListener('click', handler, true);
  }, [dirty]);
}

export function JobEditorPage() {
  const { jobId } = useParams();
  const navigate = useNavigate();
  const guard = useSessionGuard();
  const editing = Boolean(jobId);
  const { data, error: loadError, loading } = useAdminResource(editing ? `/admin/jobs/${jobId}` : null);
  const initial = useMemo(() => (editing && data ? fromContent(data.job.content, data.job.slug) : EMPTY), [editing, data]);
  const [form, setForm] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [confirmMaterial, setConfirmMaterial] = useState(false);
  const value = form ?? initial;
  const set = (patch) => setForm({ ...value, ...patch });
  const fieldError = (name) => error?.fieldErrors?.find((f) => f.field === name || f.field.startsWith(`${name}.`))?.message;

  const [closedSections, setClosedSections] = useState(() => new Set());
  const [pendingPath, setPendingPath] = useState(null);
  const [pendingFocusId, setPendingFocusId] = useState(null);
  const summaryRef = useRef(null);
  const toggleSection = (sectionId) =>
    setClosedSections((prev) => {
      const next = new Set(prev);
      if (next.has(sectionId)) next.delete(sectionId);
      else next.add(sectionId);
      return next;
    });
  const openSection = (sectionId) =>
    setClosedSections((prev) => {
      if (!prev.has(sectionId)) return prev;
      const next = new Set(prev);
      next.delete(sectionId);
      return next;
    });

  /**
   * Unsaved changes: the loaded definition vs the form as it now stands.
   * The material-change confirmation is save-flow state, not form data,
   * so it does not count here; a successful save navigates away, which is
   * what clears the guard.
   */
  const dirty = form !== null && JSON.stringify(form) !== JSON.stringify(initial);
  useUnsavedChangesGuard(dirty, setPendingPath);

  const sectionErrorCounts = {};
  for (const f of error?.fieldErrors ?? []) {
    const sectionId = sectionForField(f.field);
    if (sectionId) sectionErrorCounts[sectionId] = (sectionErrorCounts[sectionId] ?? 0) + 1;
  }

  // A failed save moves focus to the summary (the Apply pattern) and opens
  // every section holding an error, so no problem stays hidden behind a
  // collapsed section.
  useEffect(() => {
    if (!error?.fieldErrors?.length) return;
    setClosedSections((prev) => {
      const next = new Set(prev);
      for (const f of error.fieldErrors) {
        const sectionId = sectionForField(f.field);
        if (sectionId) next.delete(sectionId);
      }
      return next;
    });
    summaryRef.current?.focus();
  }, [error]);

  // Focus a control or section once opening its section has rendered it
  // visible — used by summary links and the section nav.
  useEffect(() => {
    if (!pendingFocusId) return;
    const el = document.getElementById(pendingFocusId);
    if (el) {
      el.focus();
      setPendingFocusId(null);
    }
  }, [pendingFocusId, closedSections]);

  const followSummaryLink = (event) => {
    const anchor = event.target instanceof Element ? event.target.closest('a[href^="#"]') : null;
    if (!anchor) return;
    const targetId = anchor.getAttribute('href').slice(1);
    const target = document.getElementById(targetId);
    if (target && !target.closest('[hidden]')) {
      // The browser's fragment jump does the scrolling; make sure focus
      // lands on the control too (some browsers only scroll).
      target.focus({ preventScroll: true });
      return;
    }
    const item = (error?.fieldErrors ?? [])
      .map((f) => ({ controlId: error?.code === 'MATERIAL_CHANGE_CONFIRMATION_REQUIRED' ? 'job-material-confirmation' : controlIdForField(f.field), sectionId: sectionForField(f.field) }))
      .find((entry) => entry.controlId === targetId);
    if (item?.sectionId) {
      event.preventDefault();
      openSection(item.sectionId);
      setPendingFocusId(targetId);
    }
  };

  const goToSection = (sectionId) => {
    openSection(sectionId);
    setPendingFocusId(sectionDomId(sectionId));
  };

  if (editing && loading) return <Loading />;
  if (loadError) return <ErrorAlert error={loadError} title="This Job could not be loaded" />;

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const definition = toDefinition(value);
      if (editing) {
        await adminApi.patch(`/admin/jobs/${jobId}`, { ...definition, confirmMaterialChange: confirmMaterial });
        navigate(`/admin/jobs/${jobId}`);
      } else {
        const created = await adminApi.post('/admin/jobs', definition);
        navigate(`/admin/jobs/${created.job.id}`);
      }
    } catch (failure) {
      if (!guard(failure)) setError(failure);
      setBusy(false);
    }
  };

  const questions = value.applicationConfig.screeningQuestions;
  const setQuestions = (next) => set({ applicationConfig: { ...value.applicationConfig, screeningQuestions: next } });

  return (
    <>
      <PageHeader eyebrow={<Link to="/admin/jobs">Jobs</Link>} title={editing ? `Edit: ${data?.job.title ?? ''}` : 'New Job'} lead={editing ? 'Changes to a published role apply immediately.' : 'A new Job is saved as a Draft. Publish it from its page when it is complete.'} />
      <form className={styles.form} onSubmit={submit} noValidate>
        <ErrorAlert error={error} title="Not saved" />
        <EditorErrorSummary ref={summaryRef} error={error} onFollowLink={followSummaryLink} />
        {error?.code === 'MATERIAL_CHANGE_CONFIRMATION_REQUIRED' ? (
          <label className={styles.checkbox}>
            <input id="job-material-confirmation" type="checkbox" checked={confirmMaterial} onChange={(e) => setConfirmMaterial(e.target.checked)} /> This is a genuine correction of the existing role (applications already exist)
          </label>
        ) : null}
        <nav aria-label="Job sections" className={styles.sectionNav}>
          <ul className={styles.sectionNavList}>
            {EDITOR_SECTIONS.map((section) => (
              <li key={section.id}>
                <a className={styles.sectionNavLink} href={`#${sectionDomId(section.id)}`} onClick={() => goToSection(section.id)}>
                  {section.title}
                  {sectionErrorCounts[section.id] ? <span className={styles.sectionNavCount}> · {sectionErrorCounts[section.id]} to check</span> : null}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <EditorSection sectionId="identity" title="Role identity" errorCount={sectionErrorCounts.identity ?? 0} collapsed={closedSections.has('identity')} onToggle={() => toggleSection('identity')}>
          <Field label="Title" required error={fieldError('title')} id="job-title">
            {(props) => <TextInput {...props} value={value.title} onChange={(e) => set({ title: e.target.value })} />}
          </Field>
          <Field label="URL slug" required description={editing ? 'Fixed: the slug is the role’s public address.' : 'Lowercase words joined by hyphens, e.g. security-analyst.'} error={fieldError('slug')} id="job-slug">
            {(props) => <TextInput {...props} value={value.slug} readOnly={editing} onChange={(e) => set({ slug: e.target.value })} />}
          </Field>
          <Field label="Internal occupational reference" optionalText="Optional" error={fieldError('internalOccupationalReference')} id="job-internal-reference">
            {(props) => <TextInput {...props} value={value.internalOccupationalReference} onChange={(e) => set({ internalOccupationalReference: e.target.value })} />}
          </Field>
        </EditorSection>
        <EditorSection sectionId="employment" title="Employment details" errorCount={sectionErrorCounts.employment ?? 0} collapsed={closedSections.has('employment')} onToggle={() => toggleSection('employment')}>
          <div className={styles.formRow}>
            <Field label="Location shown to candidates" error={fieldError('location')} id="job-location-display">
              {(props) => <TextInput {...props} value={value.location.displayName} onChange={(e) => set({ location: { ...value.location, displayName: e.target.value } })} />}
            </Field>
            <Field label="Country code" description="Two letters, e.g. CA." id="job-location-country">
              {(props) => <TextInput {...props} value={value.location.countryCode} maxLength={2} onChange={(e) => set({ location: { ...value.location, countryCode: e.target.value } })} />}
            </Field>
            <Field label="Region code" optionalText="Optional" id="job-location-region">
              {(props) => <TextInput {...props} value={value.location.regionCode} onChange={(e) => set({ location: { ...value.location, regionCode: e.target.value } })} />}
            </Field>
          </div>
          <div className={styles.formRow}>
            <Field label="Worksite street" optionalText="On-site only" description="Every part must also appear in the location shown to candidates." id="job-location-street">
              {(props) => <TextInput {...props} value={value.location.streetAddress} onChange={(e) => set({ location: { ...value.location, streetAddress: e.target.value } })} />}
            </Field>
            <Field label="Worksite locality" optionalText="On-site only" id="job-location-locality">
              {(props) => <TextInput {...props} value={value.location.locality} onChange={(e) => set({ location: { ...value.location, locality: e.target.value } })} />}
            </Field>
            <Field label="Worksite postal code" optionalText="On-site only" id="job-location-postal">
              {(props) => <TextInput {...props} value={value.location.postalCode} onChange={(e) => set({ location: { ...value.location, postalCode: e.target.value } })} />}
            </Field>
          </div>
          <div className={styles.formRow}>
            <Field label="Work arrangement" error={fieldError('workArrangement')} id="job-work-arrangement">
              {(props) => (
                <Select {...props} value={value.workArrangement} onChange={(e) => set({ workArrangement: e.target.value })}>
                  <option value="">Not set</option>
                  {Object.entries(ARRANGEMENTS).map(([k, l]) => (
                    <option key={k} value={k}>
                      {l}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <Field label="Employment type" error={fieldError('employmentType')} id="job-employment-type">
              {(props) => (
                <Select {...props} value={value.employmentType} onChange={(e) => set({ employmentType: e.target.value })}>
                  <option value="">Not set</option>
                  {Object.entries(EMPLOYMENT).map(([k, l]) => (
                    <option key={k} value={k}>
                      {l}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          </div>
          <Field label="Eligible work countries" optionalText="Optional" description="Fully remote roles only. Two-letter codes separated by commas, e.g. CA, DE. Leave empty for none." error={fieldError('eligibleWorkCountries')} id="job-eligible-countries">
            {(props) => <TextInput {...props} value={value.eligibleWorkCountries} onChange={(e) => set({ eligibleWorkCountries: e.target.value })} />}
          </Field>
          <div className={styles.formRow}>
            <Field label="Schedule" error={fieldError('schedule')} id="job-schedule">
              {(props) => <TextInput {...props} value={value.schedule} onChange={(e) => set({ schedule: e.target.value })} />}
            </Field>
            <Field label="Weekly hours" error={fieldError('weeklyHours')} id="job-weekly-hours">
              {(props) => <TextInput {...props} type="number" min="0" max="168" step="0.5" value={value.weeklyHours} onChange={(e) => set({ weeklyHours: e.target.value })} />}
            </Field>
          </div>
        </EditorSection>
        <EditorSection sectionId="compensation" title="Compensation" errorCount={sectionErrorCounts.compensation ?? 0} collapsed={closedSections.has('compensation')} onToggle={() => toggleSection('compensation')}>
          <div className={styles.formRow}>
            <Field label="Currency" id="job-compensation-currency">
              {(props) => (
                <Select {...props} value={value.compensation.currency} onChange={(e) => set({ compensation: { ...value.compensation, currency: e.target.value } })}>
                  {CURRENCIES.map((code) => (
                    <option key={code} value={code}>
                      {code}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <Field label={`Amount (${value.compensation.currency})`} error={fieldError('compensation')} id="job-compensation-amount">
              {(props) => <TextInput {...props} type="number" min="0" step="0.01" value={value.compensation.amount} onChange={(e) => set({ compensation: { ...value.compensation, amount: e.target.value } })} />}
            </Field>
            <Field label="Per" id="job-compensation-unit">
              {(props) => (
                <Select {...props} value={value.compensation.unit} onChange={(e) => set({ compensation: { ...value.compensation, unit: e.target.value } })}>
                  {Object.entries(UNITS).map(([k, l]) => (
                    <option key={k} value={k}>
                      {l.replace('per ', '')}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          </div>
          <Field label="Gross or net" description="Leave “Not stated” unless it has been confirmed." id="job-compensation-gross">
            {(props) => (
              <Select {...props} value={value.compensation.gross === null ? '' : String(value.compensation.gross)} onChange={(e) => set({ compensation: { ...value.compensation, gross: e.target.value === '' ? null : e.target.value === 'true' } })}>
                <option value="">Not stated</option>
                <option value="true">Gross (before deductions)</option>
                <option value="false">Net (after deductions)</option>
              </Select>
            )}
          </Field>
        </EditorSection>
        <EditorSection sectionId="description" title="Role description" errorCount={sectionErrorCounts.description ?? 0} collapsed={closedSections.has('description')} onToggle={() => toggleSection('description')}>
          <Field label="Description" error={fieldError('description')} id="job-description">
            {(props) => <TextArea {...props} rows={8} value={value.description} onChange={(e) => set({ description: e.target.value })} />}
          </Field>
        </EditorSection>
        <ListEditor label="Responsibilities" items={value.responsibilities} onChange={(responsibilities) => set({ responsibilities })} idPrefix="job-responsibilities" section={{ sectionId: 'responsibilities', errorCount: sectionErrorCounts.responsibilities ?? 0, collapsed: closedSections.has('responsibilities'), onToggle: () => toggleSection('responsibilities') }} />
        <ListEditor label="Requirements" items={value.requirements} onChange={(requirements) => set({ requirements })} idPrefix="job-requirements" section={{ sectionId: 'requirements', errorCount: sectionErrorCounts.requirements ?? 0, collapsed: closedSections.has('requirements'), onToggle: () => toggleSection('requirements') }} />
        <ListEditor label="Preferred qualifications" items={value.preferredQualifications} onChange={(preferredQualifications) => set({ preferredQualifications })} idPrefix="job-preferred" section={{ sectionId: 'preferred', errorCount: sectionErrorCounts.preferred ?? 0, collapsed: closedSections.has('preferred'), onToggle: () => toggleSection('preferred') }} />
        <EditorSection sectionId="application" title="Application form" errorCount={sectionErrorCounts.application ?? 0} collapsed={closedSections.has('application')} onToggle={() => toggleSection('application')}>
          <p className={styles.lead}>Name, email and a résumé (PDF or DOCX) are always required.</p>
          {[
            ['phone', 'Phone number'],
            ['message', 'Message to the hiring team'],
          ].map(([key, label]) => (
            <div key={key} className={styles.actions}>
              <label className={styles.checkbox}>
                <input
                  id={`job-application-${key}`}
                  type="checkbox"
                  checked={value.applicationConfig[key].enabled}
                  onChange={(e) => set({ applicationConfig: { ...value.applicationConfig, [key]: { ...value.applicationConfig[key], enabled: e.target.checked, required: e.target.checked && value.applicationConfig[key].required } } })}
                />{' '}
                Ask for {label.toLowerCase()}
              </label>
              <label className={styles.checkbox}>
                <input
                  type="checkbox"
                  disabled={!value.applicationConfig[key].enabled}
                  checked={value.applicationConfig[key].required}
                  onChange={(e) => set({ applicationConfig: { ...value.applicationConfig, [key]: { ...value.applicationConfig[key], required: e.target.checked } } })}
                />{' '}
                Required
              </label>
            </div>
          ))}
          <h3 className={styles.sectionTitle}>Screening questions</h3>
          {questions.map((question, index) => (
            <fieldset key={question.questionId ?? `new-${index}`} className={styles.fieldset}>
              <legend className={styles.legend}>Question {index + 1}</legend>
              <div className={styles.formRow}>
                <Field label="Type" id={`job-question-${index}-type`}>
                  {(props) => (
                    <Select {...props} value={question.type} disabled={Boolean(question.questionId)} onChange={(e) => setQuestions(questions.map((q, i) => (i === index ? { ...q, type: e.target.value, options: e.target.value === 'SINGLE_SELECT' ? [{ label: '' }, { label: '' }] : [] } : q)))}>
                      {Object.entries(QUESTION_TYPES).map(([k, l]) => (
                        <option key={k} value={k}>
                          {l}
                        </option>
                      ))}
                    </Select>
                  )}
                </Field>
                <label className={styles.checkbox}>
                  <input id={`job-question-${index}-required`} type="checkbox" checked={question.required} onChange={(e) => setQuestions(questions.map((q, i) => (i === index ? { ...q, required: e.target.checked } : q)))} /> Required
                </label>
              </div>
              <Field label="Question" id={`job-question-${index}-prompt`}>
                {(props) => <TextInput {...props} value={question.prompt} onChange={(e) => setQuestions(questions.map((q, i) => (i === index ? { ...q, prompt: e.target.value } : q)))} />}
              </Field>
              {question.type === 'SINGLE_SELECT' ? (
                <ListEditor
                  label="Options"
                  items={question.options.map((o) => o.label)}
                  idPrefix={`job-question-${index}-option`}
                  onChange={(labels) => setQuestions(questions.map((q, i) => (i === index ? { ...q, options: labels.map((label, j) => ({ ...(q.options[j]?.optionId ? { optionId: q.options[j].optionId } : {}), label })) } : q)))}
                />
              ) : null}
              <Button variant="ghost" size="compact" onClick={() => setQuestions(questions.filter((_, i) => i !== index))}>
                Remove question {index + 1}
              </Button>
            </fieldset>
          ))}
          <Button variant="secondary" size="compact" onClick={() => setQuestions([...questions, { type: 'YES_NO', prompt: '', required: false, options: [] }])}>
            Add screening question
          </Button>
        </EditorSection>
        <EditorSection sectionId="publication" title="Publication" errorCount={sectionErrorCounts.publication ?? 0} collapsed={closedSections.has('publication')} onToggle={() => toggleSection('publication')}>
          <Field label="Closing date and time" optionalText="Optional" description="After this time the role stops accepting applications automatically." error={fieldError('closesAt')} id="job-closes-at">
            {(props) => <TextInput {...props} type="datetime-local" value={value.closesAt} onChange={(e) => set({ closesAt: e.target.value })} />}
          </Field>
        </EditorSection>
        <div className={styles.saveBar} data-testid="job-save-bar">
          <Button type="submit" loading={busy}>
            {editing ? 'Save changes' : 'Save as Draft'}
          </Button>
          <Button variant="secondary" href={editing ? `/admin/jobs/${jobId}` : '/admin/jobs'} as={Link}>
            Cancel
          </Button>
          {dirty ? <span className={`t-body-sm ${styles.muted}`}>Unsaved changes</span> : null}
        </div>
      </form>
      <ConfirmDialog
        open={Boolean(pendingPath)}
        title="Leave without saving?"
        body="You have unsaved changes to this Job. Leaving now discards them."
        confirmLabel="Leave without saving"
        destructive
        onConfirm={() => {
          const path = pendingPath;
          setPendingPath(null);
          navigate(path);
        }}
        onCancel={() => setPendingPath(null)}
      />
    </>
  );
}
