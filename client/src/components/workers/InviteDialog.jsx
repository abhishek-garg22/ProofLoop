import { useState } from "react";
import ConfirmDialog from "../ui/ConfirmDialog";
import FormField from "../ui/FormField";

const MESSAGE_MAX = 500; // mirrors the server (invitation message)

// Mount it only while open (the parent renders it conditionally) so the form resets each time.
// Props: worker, onInvite(message) async (throw to show an error here), onCancel.
function InviteDialog({ worker, onInvite, onCancel }) {
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);

  const handleConfirm = async () => {
    if (message.trim().length > MESSAGE_MAX) {
      setError(`Message must be at most ${MESSAGE_MAX} characters`);
      return;
    }

    setSending(true);
    try {
      await onInvite(message.trim());
    } catch (err) {
      setError(err.errors?.message ?? err.message);
    } finally {
      setSending(false);
    }
  };

  return (
    <ConfirmDialog
      open
      title={`Invite ${worker.name}?`}
      confirmLabel="Send invitation"
      loading={sending}
      onConfirm={handleConfirm}
      onCancel={onCancel}
    >
      <p>{[worker.profession, worker.city].filter(Boolean).join(" · ")}</p>

      <div className="mt-4">
        <FormField
          label="Message"
          name="message"
          as="textarea"
          rows={4}
          value={message}
          onChange={(event) => {
            setMessage(event.target.value);
            setError("");
          }}
          error={error}
          hint="Optional. Tell them what you need."
          counter={{ current: message.length, max: MESSAGE_MAX }}
        />
      </div>
    </ConfirmDialog>
  );
}

export default InviteDialog;
