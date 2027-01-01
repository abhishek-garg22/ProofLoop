import FormField from "../ui/FormField";
import { APPLICATION_LIMITS } from "../../utils/applicationOptions";

// The message and proposed-amount inputs, shared by the apply form and the accept dialog.
function ApplicationFields({
  values,
  errors,
  onChange,
  currency,
  messageRequired = true,
  messageHint,
}) {
  return (
    <div className="space-y-5">
      <FormField
        label="Message"
        name="message"
        as="textarea"
        rows={5}
        value={values.message}
        onChange={onChange}
        error={errors.message}
        hint={messageHint}
        counter={{
          current: values.message.length,
          max: APPLICATION_LIMITS.MESSAGE_MAX,
        }}
        required={messageRequired}
      />

      <FormField
        label={`Proposed amount (${currency})`}
        name="proposedAmount"
        value={values.proposedAmount}
        onChange={onChange}
        error={errors.proposedAmount}
        hint="Leave empty to work for the job's budget."
        inputMode="decimal"
        autoComplete="off"
        placeholder="450"
      />
    </div>
  );
}

export default ApplicationFields;
