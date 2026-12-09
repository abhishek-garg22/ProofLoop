// Splits an API error into messages for individual form fields and one general message.
// `knownFields` lists the field names the form actually shows.
//
// - { errors: { email: "..." } }  -> shown under the email field
// - no per-field errors           -> the general message (e.g. "Invalid email or password")
export function splitApiError(error, knownFields) {
  const fieldErrors = {};
  const unmapped = [];

  if (error?.errors && typeof error.errors === "object") {
    for (const [field, message] of Object.entries(error.errors)) {
      if (knownFields.includes(field)) {
        fieldErrors[field] = message;
      } else {
        unmapped.push(message);
      }
    }
  }

  let formError = "";
  if (unmapped.length > 0) {
    formError = unmapped.join(" ");
  } else if (Object.keys(fieldErrors).length === 0) {
    formError = error?.message || "Something went wrong. Please try again.";
  }

  return { fieldErrors, formError };
}
