import { checkText } from "./validators";
import { splitApiError } from "./errors";
import { APPLICATION_LIMITS } from "./applicationOptions";

// Client-side rules for the application form (mirrors server/src/validators/applicationValidators.js).
// A convenience only: the server always validates again.

export const EMPTY_APPLICATION_FORM = { message: "", proposedAmount: "" };

// `messageOptional`: used when accepting an invitation, where an empty message means "use the default".
export function validateApplicationForm(
  values,
  { messageOptional = false } = {},
) {
  const errors = {};

  if (!(messageOptional && values.message.trim() === "")) {
    const error = checkText(values.message, "Message", {
      min: APPLICATION_LIMITS.MESSAGE_MIN,
      max: APPLICATION_LIMITS.MESSAGE_MAX,
    });
    if (error) errors.message = error;
  }

  const amount = values.proposedAmount.trim();
  if (amount !== "") {
    if (!/^\d+(\.\d{1,2})?$/.test(amount)) {
      errors.proposedAmount = "Enter a number with up to 2 decimal places";
    } else if (
      Number(amount) < APPLICATION_LIMITS.AMOUNT_MIN ||
      Number(amount) > APPLICATION_LIMITS.AMOUNT_MAX
    ) {
      errors.proposedAmount = `Amount must be between ${APPLICATION_LIMITS.AMOUNT_MIN} and ${APPLICATION_LIMITS.AMOUNT_MAX.toLocaleString("en-US")}`;
    }
  }

  return errors;
}

// The request body: empty optional fields are left out.
export function buildApplicationPayload(values) {
  const payload = {};

  const message = values.message.trim();
  if (message) payload.message = message;

  const amount = values.proposedAmount.trim();
  if (amount) payload.proposedAmount = Number(amount);

  return payload;
}

export const splitApplicationApiError = (error) =>
  splitApiError(error, ["message", "proposedAmount"]);
