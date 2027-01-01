import { useState } from "react";
import Alert from "../ui/Alert";
import ConfirmDialog from "../ui/ConfirmDialog";
import ApplicationFields from "../applications/ApplicationFields";
import {
  EMPTY_APPLICATION_FORM,
  buildApplicationPayload,
  splitApplicationApiError,
  validateApplicationForm,
} from "../../utils/applicationValidators";

// Props: invitation (with its job summary), onAccept(payload) async (throw to show an error here),
// onCancel.
function AcceptInvitationDialog({ invitation, onAccept, onCancel }) {
  const [values, setValues] = useState(EMPTY_APPLICATION_FORM);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    setFieldErrors((current) => ({ ...current, [name]: undefined }));
  };

  const handleConfirm = async () => {
    setFormError("");

    const errors = validateApplicationForm(values, { messageOptional: true });
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSubmitting(true);
    try {
      await onAccept(buildApplicationPayload(values));
    } catch (err) {
      const { fieldErrors: serverFieldErrors, formError: serverFormError } =
        splitApplicationApiError(err);
      setFieldErrors(serverFieldErrors);
      setFormError(serverFormError);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ConfirmDialog
      open
      title="Accept this invitation?"
      confirmLabel="Accept and apply"
      loading={submitting}
      onConfirm={handleConfirm}
      onCancel={onCancel}
    >
      <p>
        Accepting sends your application for &quot;{invitation.job.title}&quot;.
      </p>

      {formError && (
        <Alert variant="error" className="mt-3">
          {formError}
        </Alert>
      )}

      <div className="mt-4">
        <ApplicationFields
          values={values}
          errors={fieldErrors}
          onChange={handleChange}
          currency={invitation.job.budget.currency}
          messageRequired={false}
          messageHint="Optional. Leave empty to send a short default message."
        />
      </div>
    </ConfirmDialog>
  );
}

export default AcceptInvitationDialog;
