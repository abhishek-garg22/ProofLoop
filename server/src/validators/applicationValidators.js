import ApiError from "../utils/ApiError.js";
import {
  APPLICATION_LIMITS,
  APPLICATION_STATUS_VALUES,
} from "../utils/applicationConstants.js";
import { isObjectIdString } from "../utils/ids.js";
import {
  isPlainObject,
  readText,
  throwIfInvalid,
} from "./validationHelpers.js";

// Reads ONLY { message, proposedAmount } from the body. Anything else (status, worker,
// job, source...) is ignored. Returns { message, proposedAmount } with proposedAmount null
// when it was not given.
export const validateApplication = (body) => {
  const data = isPlainObject(body) ? body : {};
  const errors = {};

  const message = readText(data, "message", "Message", errors, {
    min: APPLICATION_LIMITS.MESSAGE_MIN,
    max: APPLICATION_LIMITS.MESSAGE_MAX,
  });

  let proposedAmount = null;
  const raw = data.proposedAmount;

  if (raw !== undefined && raw !== null) {
    if (typeof raw !== "number" || !Number.isFinite(raw)) {
      errors.proposedAmount = "Proposed amount must be a number";
    } else if (
      raw < APPLICATION_LIMITS.AMOUNT_MIN ||
      raw > APPLICATION_LIMITS.AMOUNT_MAX
    ) {
      errors.proposedAmount =
        `Proposed amount must be between ${APPLICATION_LIMITS.AMOUNT_MIN} and ` +
        APPLICATION_LIMITS.AMOUNT_MAX.toLocaleString("en-US");
    } else if (Math.abs(raw * 100 - Math.round(raw * 100)) > 1e-6) {
      errors.proposedAmount =
        "Proposed amount can have at most 2 decimal places";
    } else {
      proposedAmount = raw;
    }
  }

  throwIfInvalid(errors);
  return { message, proposedAmount };
};

// The optional ?status= and ?job= filters of the list endpoints.
export const validateApplicationQuery = (query) => {
  const errors = {};
  let status;
  let jobId;

  if (query?.status !== undefined) {
    if (
      typeof query.status === "string" &&
      APPLICATION_STATUS_VALUES.includes(query.status)
    ) {
      status = query.status;
    } else {
      errors.status = `Status must be one of: ${APPLICATION_STATUS_VALUES.join(", ")}`;
    }
  }

  if (query?.job !== undefined) {
    if (isObjectIdString(query.job)) {
      jobId = query.job;
    } else {
      errors.job = "Job must be a valid job id";
    }
  }

  throwIfInvalid(errors);
  return { status, jobId };
};
