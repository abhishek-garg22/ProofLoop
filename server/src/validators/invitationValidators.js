import { isObjectIdString } from "../utils/ids.js";
import {
  DEFAULT_ACCEPT_MESSAGE,
  INVITATION_LIMITS,
  INVITATION_STATUS_VALUES,
} from "../utils/invitationConstants.js";
import { validateApplication } from "./applicationValidators.js";
import { isPlainObject, throwIfInvalid } from "./validationHelpers.js";

// Reads ONLY { workerId, message } (everything else is ignored). The message is optional.
export const validateInvitation = (body) => {
  const data = isPlainObject(body) ? body : {};
  const errors = {};

  let workerId;
  if (isObjectIdString(data.workerId)) {
    workerId = data.workerId;
  } else {
    errors.workerId = "Choose a worker to invite";
  }

  let message = "";
  const raw = data.message;
  if (raw !== undefined && raw !== null) {
    if (typeof raw !== "string") {
      errors.message = "Message must be text";
    } else if (raw.trim().length > INVITATION_LIMITS.MESSAGE_MAX) {
      errors.message = `Message must be at most ${INVITATION_LIMITS.MESSAGE_MAX} characters`;
    } else {
      message = raw.trim();
    }
  }

  throwIfInvalid(errors);
  return { workerId, message };
};

// Accepting an invitation creates an application. The message and proposed amount are
// optional here; without a message the default one is used. Either way the values go
// through the SAME validation as any application, so what is stored is always valid.
export const validateAcceptance = (body) => {
  const data = isPlainObject(body) ? body : {};
  const raw = data.message;
  const useDefault =
    raw === undefined ||
    raw === null ||
    (typeof raw === "string" && raw.trim() === "");

  return validateApplication({
    message: useDefault ? DEFAULT_ACCEPT_MESSAGE : raw,
    proposedAmount: data.proposedAmount,
  });
};

// The optional ?status= and ?job= filters of the invitation lists.
export const validateInvitationQuery = (query) => {
  const errors = {};
  let status;
  let jobId;

  if (query?.status !== undefined) {
    if (
      typeof query.status === "string" &&
      INVITATION_STATUS_VALUES.includes(query.status)
    ) {
      status = query.status;
    } else {
      errors.status = `Status must be one of: ${INVITATION_STATUS_VALUES.join(", ")}`;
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
