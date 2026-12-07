import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import Container from '../components/layout/Container/Container.jsx';
import Section, { SectionEyebrow, SectionHeader } from '../components/layout/Section/Section.jsx';
import Button from '../components/ui/Button/Button.jsx';
import TextLink from '../components/ui/TextLink/TextLink.jsx';
import Field from '../components/ui/Field/Field.jsx';
import Select from '../components/ui/Select/Select.jsx';
import TextInput from '../components/ui/TextInput/TextInput.jsx';
import LoadingSkeleton from '../components/ui/LoadingSkeleton/LoadingSkeleton.jsx';
import EmptyState from '../components/ui/EmptyState/EmptyState.jsx';
import ErrorState from '../components/ui/ErrorState/ErrorState.jsx';
import StatusMessage from '../components/ui/StatusMessage/StatusMessage.jsx';
import PageMeta from '../components/seo/PageMeta.jsx';
import { STATIC_HEADS } from '../seo/routeHeads.js';
import JobRow from '../features/jobs/components/JobRow.jsx';
import RegionSelector from '../features/jobs/components/RegionSelector.jsx';
import useActiveRegion from '../features/jobs/hooks/useActiveRegion.js';
import { getJobsService } from '../features/jobs/api/jobsService.js';
import useAsyncResource, { RESOURCE_STATUS } from '../features/jobs/hooks/useAsyncResource.js';
import resolveJobMarketPresentation from '../features/jobs/utils/resolveJobMarketPresentation.js';
import { FOCUS_LANDING, focusLanding, useRetryFocus } from '../hooks/useFocusLanding.js';
import { ROUTES, jobRoute } from '../routes/paths.js';
import {
  CAREERS_HERO, WORK_CONTEXT, OPEN_ROLES, RECRUITMENT_PROCESS, PRIVACY_NOTE,
} from './CareersPage.content.js';
import styles from './CareersPage.module.css';

/**
 * Careers — Doc 18 section 68, Doc 05 sections 74-84, Doc 06 sections 77-93.
 *
 * Composition: hero, work context, open roles (loading / list / empty / error),
 * recruitment process, privacy context.
 *
 * DATA TRUTH
 * Role data comes exclusively from the Jobs service. The four states are
 * mutually exclusive and derived from the real request outcome:
 *   - loading  : request in flight
 *   - list     : successful response with items
 *   - empty    : successful response with items: []  ← the ONLY empty condition
 *   - error    : any failure, including 503, network loss and malformed payload
 *
 * A failure is never shown as "no open roles" (Doc 09 section 57), and no Job
 * value is embedded in this component. Before Release B exists, a real browser
 * will legitimately show the error state — that is the honest outcome, not a
 * reason to substitute fixtures.
 *
 * SEARCH & FILTERS (D1, UX Proposal 4)
 * The service returns the complete catalogue (jobsApi pages through the list
 * endpoint), so search and the arrangement / type / location filters run
 * locally over every open role — no per-keystroke request, no server page
 * the count could silently describe instead of the whole. Matching uses the
 * SAME region-resolved presentation JobRow renders, so what a visitor reads
 * on a row is exactly what the controls matched (filter truth = row truth).
 * A control is offered only when it can change the outcome: a facet renders
 * only at two or more distinct values in the catalogue, and the search field
 * only at two or more roles. State lives in URL search parameters alongside
 * `region` (Doc 13: never web storage); an unknown parameter value degrades
 * to the default rather than erroring. Filtering adds a fifth state —
 * no-matches — which is a successful result, never the zero-roles copy and
 * never an error.
 */

const FILTER_PARAMS = ['q', 'arrangement', 'type', 'location'];

/** Distinct non-null values, in catalogue order of first appearance. */
function distinctValues(values) {
  return [...new Set(values.filter(Boolean))];
}

export default function CareersPage() {
  const { region, setRegion, withRegion } = useActiveRegion();
  const [searchParams, setSearchParams] = useSearchParams();
  const loadJobs = useCallback(({ signal }) => getJobsService().getPublishedJobs({ signal }), []);
  const { status, data, reload } = useAsyncResource(loadJobs);
  // C5: after Try Again resolves, focus lands on the Open Roles heading instead of falling to <body>.
  const retry = useRetryFocus(status, reload, RESOURCE_STATUS.LOADING);

  const jobs = status === RESOURCE_STATUS.SUCCESS && Array.isArray(data?.items) ? data.items : [];

  /*
   * One presentation per role for the active region, resolved once: the rows
   * render it, the search and filters match it, the facet options derive
   * from it. The three can therefore never disagree.
   */
  const catalogue = useMemo(
    () => jobs.map((job) => ({ job, presentation: resolveJobMarketPresentation(job, region) })),
    [jobs, region],
  );

  const arrangementOptions = useMemo(
    () => distinctValues(catalogue.map(({ presentation }) => presentation.workArrangementLabel)),
    [catalogue],
  );
  const employmentTypeOptions = useMemo(
    () => distinctValues(catalogue.map(({ presentation }) => presentation.employmentTypeLabel)),
    [catalogue],
  );
  const locationOptions = useMemo(
    () => distinctValues(catalogue.map(({ presentation }) => presentation.locationLabel)),
    [catalogue],
  );

  /*
   * The search text is held locally (the admin toolbar's pattern) so typing
   * is never at the mercy of a navigation round-trip per keystroke; the URL
   * parameter mirrors it. The mirror is one step behind while typing, so the
   * effect re-syncs the field only when the parameter holds a value this
   * field did not write — Clear filters, history navigation, a shared link
   * opened in place — tracked by the ref.
   */
  const [searchTerm, setSearchTerm] = useState(() => searchParams.get('q') ?? '');
  const writtenTermRef = useRef(searchTerm);
  useEffect(() => {
    const paramTerm = searchParams.get('q') ?? '';
    if (paramTerm !== writtenTermRef.current) {
      writtenTermRef.current = paramTerm;
      setSearchTerm(paramTerm);
    }
  }, [searchParams]);

  /*
   * Filter state from the URL. A parameter value the catalogue does not
   * offer (a stale or hand-edited link) degrades to "All" — it never errors
   * and never filters by a value no role carries (D1-19).
   */
  const arrangementParam = searchParams.get('arrangement') ?? '';
  const arrangement = arrangementOptions.includes(arrangementParam) ? arrangementParam : '';
  const employmentTypeParam = searchParams.get('type') ?? '';
  const employmentType = employmentTypeOptions.includes(employmentTypeParam) ? employmentTypeParam : '';
  const locationParam = searchParams.get('location') ?? '';
  const location = locationOptions.includes(locationParam) ? locationParam : '';

  const term = searchTerm.trim().toLowerCase();
  const filtersActive = Boolean(term || arrangement || employmentType || location);

  const visible = useMemo(
    () =>
      catalogue.filter(({ job, presentation }) => {
        if (arrangement && presentation.workArrangementLabel !== arrangement) return false;
        if (employmentType && presentation.employmentTypeLabel !== employmentType) return false;
        if (location && presentation.locationLabel !== location) return false;
        if (term) {
          const searchable = [
            job.title,
            presentation.locationLabel,
            presentation.workArrangementLabel,
            presentation.employmentTypeLabel,
            presentation.scheduleLabel,
            presentation.weeklyHoursLabel,
            presentation.compensationLabel,
          ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();
          if (!searchable.includes(term)) return false;
        }
        return true;
      }),
    [catalogue, arrangement, employmentType, location, term],
  );

  /*
   * Filter updates replace the current history entry: a list view being
   * narrowed keystroke by keystroke is one state, not a trail of partial
   * searches. Every update preserves the other parameters, `region`
   * included (D1-09, D1-18).
   */
  const updateFilters = useCallback(
    (patch) => {
      const next = new URLSearchParams(searchParams);
      for (const [key, value] of Object.entries(patch)) {
        if (value) next.set(key, value);
        else next.delete(key);
      }
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams],
  );

  /*
   * Clearing unmounts the Clear control itself, so — as with Try Again —
   * focus lands on the Open Roles heading instead of dropping to <body>.
   */
  const clearFilters = useCallback(() => {
    const next = new URLSearchParams(searchParams);
    for (const key of FILTER_PARAMS) next.delete(key);
    setSearchParams(next, { replace: true });
    focusLanding();
  }, [searchParams, setSearchParams]);

  const showSearch = jobs.length >= 2;
  const showArrangement = arrangementOptions.length >= 2;
  const showEmploymentType = employmentTypeOptions.length >= 2;
  const showLocation = locationOptions.length >= 2;
  const showToolbar =
    jobs.length > 0 && (showSearch || showArrangement || showEmploymentType || showLocation || filtersActive);

  const countText = filtersActive
    ? `${visible.length} ${visible.length === 1 ? OPEN_ROLES.results.role : OPEN_ROLES.results.roles} ${
        visible.length === 1 ? OPEN_ROLES.results.matchesOne : OPEN_ROLES.results.matchesMany
      }`
    : `${jobs.length} ${jobs.length === 1 ? OPEN_ROLES.results.role : OPEN_ROLES.results.roles}`;

  return (
    <>
      <PageMeta {...STATIC_HEADS.CAREERS} />

      <section className={styles.hero} aria-labelledby="careers-hero-heading">
        <Container width="wide">
          <div className={styles.heroInner}>
            <p className="t-eyebrow">{CAREERS_HERO.eyebrow}</p>
            <h1 id="careers-hero-heading" className="t-h1">{CAREERS_HERO.heading}</h1>
            <span className={styles.heroRule} aria-hidden="true" />
            <p className={`t-body-lg ${styles.heroBody}`}>{CAREERS_HERO.body}</p>
          </div>
        </Container>
      </section>

      <Section spacing="lg" aria-labelledby="careers-context-heading">
        <Container width="wide">
          <div className={styles.contextGrid}>
            <div>
              <SectionEyebrow>{WORK_CONTEXT.eyebrow}</SectionEyebrow>
              <h2 id="careers-context-heading" className="t-h2">
                {WORK_CONTEXT.heading}
              </h2>
            </div>
            <div className={styles.contextBody}>
              {WORK_CONTEXT.paragraphs.map((paragraph) => (
                <p key={paragraph} className={`t-body-lg ${styles.contextParagraph}`}>{paragraph}</p>
              ))}
            </div>
          </div>
        </Container>
      </Section>

      <Section spacing="lg" surface="secondary" aria-labelledby="careers-roles-heading">
        <Container width="wide">
          <div className={styles.rolesHeader}>
            <h2 id="careers-roles-heading" className="t-h2" {...FOCUS_LANDING}>{OPEN_ROLES.heading}</h2>
            <p className={`t-body-lg ${styles.rolesIntro}`}>{OPEN_ROLES.intro}</p>
          </div>

          {/*
            One compact regional control for the whole list, rather than a badge
            repeated on every row, which would be noise at list density.
          */}
          <RegionSelector region={region} onChange={setRegion} standalone />

          {status === RESOURCE_STATUS.LOADING ? (
            <div data-testid="careers-loading">
              {/* Announced once; the placeholder bars carry no fake titles. */}
              <StatusMessage visible={false}>{OPEN_ROLES.loadingStatus}</StatusMessage>
              <div className={styles.skeletonList} aria-hidden="true">
                {[0, 1, 2].map((index) => (
                  <div key={index} className={styles.skeletonRow}>
                    {/*
                      label="" on purpose: the StatusMessage above already
                      announces loading once. Letting each skeleton carry its
                      own label would repeat the same status four times.
                    */}
                    <LoadingSkeleton lines={2} label="" />
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {status === RESOURCE_STATUS.SUCCESS && jobs.length > 0 ? (
            <>
              {showToolbar ? (
                <form
                  role="search"
                  className={styles.filterBar}
                  onSubmit={(event) => event.preventDefault()}
                >
                  {showSearch ? (
                    <Field label={OPEN_ROLES.filters.searchLabel} className={styles.filterSearch}>
                      {(props) => (
                        <TextInput
                          {...props}
                          type="search"
                          value={searchTerm}
                          onChange={(event) => {
                            writtenTermRef.current = event.target.value;
                            setSearchTerm(event.target.value);
                            updateFilters({ q: event.target.value });
                          }}
                        />
                      )}
                    </Field>
                  ) : null}

                  {showArrangement ? (
                    <Field label={OPEN_ROLES.filters.arrangementLabel} className={styles.filterSelect}>
                      {(props) => (
                        <Select
                          {...props}
                          value={arrangement}
                          onChange={(event) => updateFilters({ arrangement: event.target.value })}
                        >
                          <option value="">{OPEN_ROLES.filters.allOption}</option>
                          {arrangementOptions.map((option) => (
                            <option key={option} value={option}>
                              {option}
                            </option>
                          ))}
                        </Select>
                      )}
                    </Field>
                  ) : null}

                  {showEmploymentType ? (
                    <Field label={OPEN_ROLES.filters.employmentTypeLabel} className={styles.filterSelect}>
                      {(props) => (
                        <Select
                          {...props}
                          value={employmentType}
                          onChange={(event) => updateFilters({ type: event.target.value })}
                        >
                          <option value="">{OPEN_ROLES.filters.allOption}</option>
                          {employmentTypeOptions.map((option) => (
                            <option key={option} value={option}>
                              {option}
                            </option>
                          ))}
                        </Select>
                      )}
                    </Field>
                  ) : null}

                  {showLocation ? (
                    <Field label={OPEN_ROLES.filters.locationLabel} className={styles.filterSelect}>
                      {(props) => (
                        <Select
                          {...props}
                          value={location}
                          onChange={(event) => updateFilters({ location: event.target.value })}
                        >
                          <option value="">{OPEN_ROLES.filters.allOption}</option>
                          {locationOptions.map((option) => (
                            <option key={option} value={option}>
                              {option}
                            </option>
                          ))}
                        </Select>
                      )}
                    </Field>
                  ) : null}

                  {filtersActive ? (
                    <div className={styles.clearAction}>
                      <Button type="button" variant="ghost" onClick={clearFilters}>
                        {OPEN_ROLES.filters.clearAction}
                      </Button>
                    </div>
                  ) : null}
                </form>
              ) : null}

              {/* Announced politely as it changes; typing never moves focus (D1-22). */}
              <StatusMessage className={styles.resultCount}>{countText}</StatusMessage>

              {visible.length > 0 ? (
                <ul className={styles.roleList} data-testid="careers-job-list">
                  {visible.map(({ job }) => (
                    <JobRow
                      key={job.slug}
                      job={job}
                      region={region}
                      // Carries the active view through to Job Detail.
                      toJobHref={(slug) => withRegion(jobRoute(slug))}
                    />
                  ))}
                </ul>
              ) : (
                <div className={styles.stateBlock} data-testid="careers-no-matches">
                  <EmptyState
                    title={OPEN_ROLES.noMatches.heading}
                    action={
                      <Button type="button" variant="ghost" onClick={clearFilters}>
                        {OPEN_ROLES.filters.clearAction}
                      </Button>
                    }
                  >
                    {OPEN_ROLES.noMatches.body}
                  </EmptyState>
                </div>
              )}
            </>
          ) : null}

          {status === RESOURCE_STATUS.SUCCESS && jobs.length === 0 ? (
            <div className={styles.stateBlock} data-testid="careers-empty">
              <EmptyState
                title={OPEN_ROLES.empty.heading}
                action={
                  <>
                    <TextLink as={Link} to={ROUTES.ABOUT}>
                      {OPEN_ROLES.empty.aboutAction}
                    </TextLink>{' '}
                    <TextLink as={Link} to={ROUTES.CONTACT}>
                      {OPEN_ROLES.empty.contactAction}
                    </TextLink>
                  </>
                }
              >
                {OPEN_ROLES.empty.body}
              </EmptyState>
            </div>
          ) : null}

          {status === RESOURCE_STATUS.ERROR ? (
            <div className={styles.stateBlock} data-testid="careers-error">
              {/* Retry issues a genuinely new request; there is no automatic loop. */}
              <ErrorState
                title={OPEN_ROLES.error.heading}
                message={OPEN_ROLES.error.body}
                retryLabel={OPEN_ROLES.error.retry}
                onRetry={retry}
              />
            </div>
          ) : null}
        </Container>
      </Section>

      <Section spacing="lg" aria-labelledby="careers-process-heading">
        <Container width="wide">
          <div className={styles.processGrid}>
            <h2 id="careers-process-heading" className="t-h2">{RECRUITMENT_PROCESS.heading}</h2>
            <div className={styles.contextBody}>
              {RECRUITMENT_PROCESS.paragraphs.map((paragraph) => (
                <p key={paragraph} className={`t-body-lg ${styles.contextParagraph}`}>{paragraph}</p>
              ))}
            </div>
          </div>

          <p className={`t-body-sm ${styles.privacyNote}`}>
            <span>{PRIVACY_NOTE.text}</span>
            <TextLink as={Link} to={ROUTES.PRIVACY}>{PRIVACY_NOTE.linkLabel}</TextLink>
          </p>
        </Container>
      </Section>
    </>
  );
}
