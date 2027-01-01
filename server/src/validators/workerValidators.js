import { isObjectIdString } from "../utils/ids.js";
import { throwIfInvalid } from "./validationHelpers.js";

const SEARCH_MAX = 50;

// The optional ?search= and ?jobId= of the worker directory.
export const validateWorkerSearch = (query) => {
  const errors = {};
  let search;
  let jobId;

  if (query?.search !== undefined) {
    if (typeof query.search !== "string") {
      errors.search = "Search must be text";
    } else {
      const trimmed = query.search.trim();

      if (trimmed.length > SEARCH_MAX) {
        errors.search = `Search must be at most ${SEARCH_MAX} characters`;
      } else if (trimmed) {
        search = trimmed;
      }
    }
  }

  if (query?.jobId !== undefined) {
    if (isObjectIdString(query.jobId)) {
      jobId = query.jobId;
    } else {
      errors.jobId = "Job must be a valid job id";
    }
  }

  throwIfInvalid(errors);
  return { search, jobId };
};
