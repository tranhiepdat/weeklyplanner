import { useCallback, useId, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { advance, shortDate } from "../lib/catalog";

const swipeThreshold = 70;
export function TaskCheck({ checked, label, onChange, onShift, date, disabled = false, children }) {
  const id = useId();
  const touch = useRef(null);
  const [preview, setPreview] = useState(0);
  const cancel = useCallback(() => {
    touch.current = null;
    setPreview(0);
  }, []);
  // A native listener can cancel horizontal momentum. Otherwise Chrome may
  // consume the next tap (including Undo) to stop a fling after a fast swipe.
  const bindSwipe = useCallback(
    (el) => {
      if (!el) return;
      function move(e) {
        const start = touch.current;
        if (!start) return;
        if (!e.cancelable || e.touches.length !== 1) return cancel();
        const dx = e.touches[0].clientX - start.x;
        const dy = e.touches[0].clientY - start.y;
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 10) return setPreview(0);
        if (Math.abs(dx) < Math.abs(dy) * 1.5) return cancel();
        e.preventDefault();
        start.horizontal = true;
        setPreview(Math.sign(dx) * (Math.abs(dx) >= swipeThreshold ? 2 : 1));
      }
      el.addEventListener("touchmove", move, { passive: false });
      return () => el.removeEventListener("touchmove", move);
    },
    [cancel],
  );
  function start(e) {
    if (!onShift || e.touches.length !== 1) return cancel();
    const point = e.touches[0];
    touch.current = { x: point.clientX, y: point.clientY };
  }
  function end(e) {
    const origin = touch.current;
    cancel();
    if (!origin?.horizontal || e.touches.length) return;
    const dx = e.changedTouches[0].clientX - origin.x;
    if (Math.abs(dx) >= swipeThreshold) onShift?.(Math.sign(dx));
  }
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
      <label
        className="task-content"
        htmlFor={id}
        ref={bindSwipe}
        onTouchStart={start}
        onTouchEnd={end}
        onTouchCancel={cancel}
      >
        {children}
      </label>
      {preview !== 0 && (
        <span className="day-preview" data-ready={Math.abs(preview) === 2} aria-hidden="true">
          {preview < 0 && <ArrowLeft size={18} />}
          {preview < 0 ? "Hôm trước" : "Hôm sau"} · {shortDate(advance(date, Math.sign(preview)))}
          {preview > 0 && <ArrowRight size={18} />}
        </span>
      )}
    </>
  );
}
