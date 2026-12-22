import { useId } from "react";
import { Check } from "lucide-react";

export function TaskCheck({ checked, label, onChange, disabled = false, children }) {
  const id = useId();
  return (
    <>
      <button
        type="button"
        id={id}
        role="checkbox"
        aria-checked={checked}
        aria-label={label}
        className="plain checkbox"
        disabled={disabled}
        onClick={onChange}
      >
        <span>
          <Check aria-hidden="true" size={15} strokeWidth={3.5} />
        </span>
      </button>
      <label className="task-content" htmlFor={id}>
        {children}
      </label>
    </>
  );
}
