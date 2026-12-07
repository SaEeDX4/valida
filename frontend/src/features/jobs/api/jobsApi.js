import { apiRequest, ApiError, API_ERROR_TYPE } from '../../../services/api/apiClient.js';
import { isUsableJobDetail, isUsableJobListItem } from './jobContract.js';

/**
 * Jobs API module (Doc 09 sections 48-70).
 *
 * The only place in the frontend that knows the Jobs endpoint paths. Pages,
 * components and hooks never call fetch directly.
 *
 * The contract checks live in jobContract.js (C4) and are re-exported here.
 */

export {
  isUsableApplicationForm,
  isUsableJobDetail,
  isUsableJobListItem,
  isValidJobSlug,
  JOB_SLUG_PATTERN,
} from './jobContract.js';

const isPlainObject = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);

/** The backend's maximum list page size (job.validation.js: limit max 50). */
const LIST_PAGE_SIZE = 50;

/** Fetches and contract-checks one page of the published-jobs list. */
async function fetchPublishedJobsPage(page, { signal } = {}) {
  const { data, requestId } = await apiRequest(
    `/api/v1/jobs?page=${page}&limit=${LIST_PAGE_SIZE}`,
    { signal },
  );

  if (!Array.isArray(data.items)) {
    throw new ApiError({
      type: API_ERROR_TYPE.MALFORMED,
      message: 'The list of roles could not be read.',
      requestId,
    });
  }

  /*
   * Contract check. A response whose rows cannot be rendered is malformed, not
   * empty — dropping unusable rows silently would turn a broken payload into
   * "no open roles", which is exactly the conflation this milestone forbids.
   */
  if (!data.items.every(isUsableJobListItem)) {
    throw new ApiError({
      type: API_ERROR_TYPE.MALFORMED,
      message: 'The list of roles could not be read.',
      requestId,
    });
  }

  return {
    items: data.items,
    pagination: isPlainObject(data.pagination) ? data.pagination : null,
    requestId,
  };
}

/**
 * GET /api/v1/jobs — the COMPLETE catalogue of published jobs.
 *
 * Returns `{ items, pagination }` where `items` is every open role, not one
 * server page. A successful response carrying an empty array is a valid
 * result and is returned as such — the caller distinguishes "no roles" from
 * "could not load", and this module never conflates them.
 *
 * RETRIEVAL BEHAVIOUR (D1-13): the list endpoint paginates (default 20,
 * maximum 50 per page) and accepts no other parameters, so this function
 * requests pages at the maximum size, in server order, until the catalogue
 * the first page's `pagination` describes is complete. Before D1 the Careers
 * page read only the first response and silently dropped every role past
 * the first page. A response without pagination is a complete catalogue in
 * itself (the development-fixture shape). If ANY page fails or is malformed
 * the whole call rejects: a partial catalogue is never returned as if it
 * were the whole, because search, filters and the role count on Careers all
 * describe this set.
 */
export async function getPublishedJobs({ signal } = {}) {
  const first = await fetchPublishedJobsPage(1, { signal });
  const { totalPages, total } = first.pagination ?? {};
  if (!Number.isInteger(totalPages) || totalPages <= 1) return first;

  const items = [...first.items];
  for (let page = 2; page <= totalPages; page += 1) {
    if (Number.isInteger(total) && items.length >= total) break;
    const next = await fetchPublishedJobsPage(page, { signal });
    items.push(...next.items);
  }

  return { items, pagination: first.pagination, requestId: first.requestId };
}

/**
 * GET /api/v1/jobs/:jobSlug
 *
 * Returns the public Job DTO. An unknown, draft, archived or otherwise
 * nonpublic slug produces a 404 JOB_NOT_FOUND from the server, which surfaces
 * as an ApiError — the caller maps that to the safe "unavailable" state
 * without ever learning which internal state caused it (Doc 09 sections 46, 61).
 */
export async function getPublishedJobBySlug(jobSlug, { signal } = {}) {
  const { data, requestId } = await apiRequest(
    `/api/v1/jobs/${encodeURIComponent(jobSlug)}`,
    { signal },
  );

  // Malformed detail data becomes an error state, never a broken page or a
  // false "unavailable" claim about a role that may well exist.
  if (!isUsableJobDetail(data)) {
    throw new ApiError({
      type: API_ERROR_TYPE.MALFORMED,
      message: 'This role could not be read.',
      requestId,
    });
  }

  return { job: data, requestId };
}
