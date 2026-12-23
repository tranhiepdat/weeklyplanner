import { useCallback, useEffect, useId, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { advance, shortDate } from "../lib/catalog";

const swipeThreshold = 70;
function direction(dx, dy) {
  if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(dy) * 1.5) return 0;
  return Math.sign(dx) * (Math.abs(dx) >= swipeThreshold ? 2 : 1);
}

export function TaskCheck({ checked, label, onChange, onShift, date, disabled = false, children }) {
  const id = useId();
  const touch = useRef(null);
  const drag = useRef(null);
  const suppressClick = useRef(false);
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
        const next = direction(dx, dy);
        if (!next) return cancel();
        e.preventDefault();
        start.horizontal = true;
        setPreview(next);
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

  // A mouse has no implicit capture. Keep the originating label or checkbox
  // as the target even if the pointer crosses another button or leaves the row.
  function stopDrag() {
    drag.current?.detach();
    drag.current = null;
    setPreview(0);
  }
  function cancelDrag(e) {
    if (drag.current?.id !== e.pointerId) return;
    suppressClick.current = true;
    stopDrag();
  }
  useEffect(() => () => drag.current?.detach(), []);

  function track(e) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return 0;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (Math.hypot(dx, dy) > 5) suppressClick.current = true;
    if (Math.abs(dy) >= 10 && Math.abs(dy) > Math.abs(dx)) d.vertical = true;
    return d.vertical ? 0 : direction(dx, dy);
  }

  const pointerHandlers = {
    onPointerDown(e) {
      if (!e.isPrimary || e.button !== 0) return;
      suppressClick.current = false;
      // Touch is handled by the non-passive listener above, once per swipe.
      if (e.pointerType === "touch" || !onShift || disabled) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      const abort = () => {
        suppressClick.current = true;
        stopDrag();
      };
      const escape = (event) => {
        if (event.key === "Escape") abort();
      };
      drag.current = {
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        detach() {
          window.removeEventListener("blur", abort);
          document.removeEventListener("keydown", escape);
        },
      };
      window.addEventListener("blur", abort);
      document.addEventListener("keydown", escape);
    },
    onPointerMove(e) {
      if (drag.current?.id === e.pointerId) setPreview(track(e));
    },
    onPointerUp(e) {
      if (drag.current?.id !== e.pointerId) return;
      const shift = track(e);
      stopDrag();
      if (Math.abs(shift) === 2) onShift?.(Math.sign(shift));
    },
    onPointerCancel: cancelDrag,
    onLostPointerCapture: cancelDrag,
    onClickCapture(e) {
      // Cancel the label's native checkbox activation after even a short
      // drag. A new press resets the flag and keyboard clicks have detail 0.
      if (!suppressClick.current || !e.detail) return;
      e.preventDefault();
      e.stopPropagation();
    },
  };
  return (
    <>
      <button
        type="button"
        id={id}
        role="checkbox"
        aria-checked={checked}
        aria-label={label}
        className="plain checkbox"
        {...pointerHandlers}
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
        title={onShift ? "Kéo sang trái hoặc phải để dời ngày" : undefined}
        {...pointerHandlers}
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
