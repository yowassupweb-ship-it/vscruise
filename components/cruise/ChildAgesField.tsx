import { useId } from "react";
import FormError from "@/components/ui/FormError";
import { CHILD_AGES_ERROR } from "@/lib/childAges";

export default function ChildAgesField({ modal, error, onChange }: { modal?: boolean; error?: boolean; onChange: () => void }) {
  const id = useId();
  return (
    <div className={modal ? `cbm__field cbm__field--wide${error ? " cbm__field--error" : ""}` : "field"}>
      <label htmlFor={id} className={modal ? undefined : "field__label"}>Укажите возраст ребенка для получения скидки</label>
      <input id={id} className={modal ? undefined : "inp"} name="childAges" type="text" maxLength={80}
        placeholder="Например, 5 или 5, 12" aria-invalid={error || undefined}
        aria-describedby={error ? `${id}-error` : undefined} onChange={onChange} />
      {error && <FormError><span id={`${id}-error`}>{CHILD_AGES_ERROR}</span></FormError>}
    </div>
  );
}
