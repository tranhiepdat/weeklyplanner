import { Check } from "lucide-react";

export function TaskCheck({ checked, label, onChange, disabled = false }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      className="plain checkbox"
      disabled={disabled}
      onClick={onChange}
    >
      <span>{checked && <Check size={15} strokeWidth={3.5} />}</span>
    </button>
  );
}
