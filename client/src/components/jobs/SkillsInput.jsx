import { useId, useRef, useState } from "react";
import { JOB_LIMITS } from "../../utils/jobOptions";

const SKILL_PATTERN = /^[\p{L}\p{N}][\p{L}\p{N} .+#/-]*$/u;

const normalize = (text) => text.trim().replace(/\s+/g, " ").toLowerCase();

function SkillsInput({
  label = "Required skills",
  name = "skills",
  value,
  onChange,
  error,
  hint,
  disabled = false,
  required = false,
}) {
  const id = useId();
  const messageId = `${id}-message`;
  const inputRef = useRef(null);
  const [draft, setDraft] = useState("");
  const [draftError, setDraftError] = useState("");

  // Adds every skill in `text` (comma-separated). Returns true when all were accepted.
  const addSkills = (text) => {
    const parts = text.split(",").map(normalize).filter(Boolean);
    const next = [...value];

    for (const skill of parts) {
      const validLength =
        skill.length >= JOB_LIMITS.SKILL_MIN &&
        skill.length <= JOB_LIMITS.SKILL_MAX;

      if (!validLength || !SKILL_PATTERN.test(skill)) {
        setDraftError(
          `A skill must be ${JOB_LIMITS.SKILL_MIN} to ${JOB_LIMITS.SKILL_MAX} characters and use only letters, numbers, spaces and . + # / -`,
        );
        return false;
      }
      if (next.includes(skill)) {
        continue; // already added
      }
      if (next.length >= JOB_LIMITS.SKILLS_MAX) {
        setDraftError(`You can add up to ${JOB_LIMITS.SKILLS_MAX} skills`);
        return false;
      }
      next.push(skill);
    }

    setDraftError("");
    onChange(next);
    return true;
  };

  const commitDraft = () => {
    if (draft.trim() === "") {
      setDraft("");
      return;
    }
    if (addSkills(draft)) {
      setDraft("");
    }
  };

  const handleChange = (event) => {
    const text = event.target.value;

    // A comma (typed or pasted) completes the skill(s) before it.
    if (text.includes(",")) {
      setDraft(addSkills(text) ? "" : text);
      return;
    }

    setDraft(text);
    if (draftError) setDraftError("");
  };

  const handleKeyDown = (event) => {
    if (event.key === "Enter") {
      event.preventDefault(); // Enter adds a skill; it must not submit the form
      commitDraft();
    } else if (event.key === "Backspace" && draft === "" && value.length > 0) {
      onChange(value.slice(0, -1));
    }
  };

  const removeSkill = (skill) =>
    onChange(value.filter((item) => item !== skill));

  const shownError = error || draftError;
  const message = shownError || hint;

  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-slate-700">
        {label}
        {!required && (
          <span className="font-normal text-slate-400"> (optional)</span>
        )}
      </label>

      <div
        onClick={() => inputRef.current?.focus()}
        className={`mt-1 flex flex-wrap items-center gap-2 rounded-lg border px-2.5 py-2 focus-within:ring-2 ${
          disabled ? "bg-slate-50" : "bg-white"
        } ${
          shownError
            ? "border-red-500 focus-within:border-red-500 focus-within:ring-red-200"
            : "border-slate-300 focus-within:border-brand-600 focus-within:ring-brand-200"
        }`}
      >
        {value.map((skill) => (
          <span
            key={skill}
            className="inline-flex items-center gap-1 rounded-full bg-brand-50 py-1 pl-2.5 pr-1.5 text-xs font-medium text-brand-700 ring-1 ring-inset ring-brand-200"
          >
            {skill}
            {!disabled && (
              <button
                type="button"
                onClick={() => removeSkill(skill)}
                aria-label={`Remove ${skill}`}
                className="rounded-full p-0.5 text-brand-500 transition hover:bg-brand-100 hover:text-brand-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600"
              >
                <svg
                  viewBox="0 0 24 24"
                  className="h-3 w-3"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3"
                  strokeLinecap="round"
                  aria-hidden="true"
                >
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            )}
          </span>
        ))}

        {!disabled && (
          <input
            ref={inputRef}
            id={id}
            name={name}
            type="text"
            value={draft}
            onChange={handleChange}
            onKeyDown={handleKeyDown}
            onBlur={commitDraft}
            autoComplete="off"
            placeholder={
              value.length === 0
                ? "Type a skill and press Enter"
                : "Add another"
            }
            aria-required={required || undefined}
            aria-invalid={shownError ? "true" : undefined}
            aria-describedby={message ? messageId : undefined}
            className="min-w-[8rem] flex-1 border-0 bg-transparent p-0.5 text-sm text-slate-900 placeholder-slate-400 focus:outline-none"
          />
        )}
      </div>

      <div className="mt-1 flex items-start justify-between gap-3">
        {message ? (
          <p
            id={messageId}
            role={shownError ? "alert" : undefined}
            className={`text-sm ${shownError ? "text-red-600" : "text-slate-500"}`}
          >
            {message}
          </p>
        ) : (
          <span />
        )}
        <span aria-hidden="true" className="shrink-0 text-xs text-slate-400">
          {value.length}/{JOB_LIMITS.SKILLS_MAX}
        </span>
      </div>
    </div>
  );
}

export default SkillsInput;
