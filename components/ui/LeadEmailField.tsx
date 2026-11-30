import { useId } from "react";

import { FORM_ERRORS } from "@/lib/formMessages";
import { LEAD_EMAIL_MAX_LENGTH } from "@/lib/leadEmail";
import FormError from "./FormError";

export default function LeadEmailField({
  error,
  onChange,
  modal = false,
}: {
  error?: boolean;
  onChange: () => void;
  modal?: boolean;
}) {
  const id = useId();

  return (
    <div className={modal ? `cbm__field cbm__field--wide${error ? " cbm__field--error" : ""}` : "field"}>
      <label className={modal ? undefined : "field__label"} htmlFor={id}>
        Email <span className={modal ? "cbm__field-required" : "req"} aria-hidden="true">*</span>
      </label>
      <input
        id={id}
        className={modal ? undefined : "inp"}
        name="email"
        type="email"
        autoComplete="email"
        maxLength={LEAD_EMAIL_MAX_LENGTH}
        required
        aria-invalid={error || undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        onChange={onChange}
      />
      {error && <FormError><span id={`${id}-error`}>{FORM_ERRORS.email}</span></FormError>}
    </div>
  );
}
