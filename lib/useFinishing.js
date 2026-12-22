import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

// The store can save immediately. Only a local check holds its slot while
// the ink fills in. A rollback or undo is visible without waiting for a timer.
export function useFinishing(root, toggle) {
  const [stamps, setStamps] = useState(() => new Set());
  const timers = useRef(new Map());
  const restoreFocus = useRef();
  useEffect(() => {
    const pending = timers.current;
    return () => {
      for (const timer of pending.values()) clearTimeout(timer);
    };
  }, []);
  useLayoutEffect(() => {
    const selector = restoreFocus.current;
    if (!selector) return;
    restoreFocus.current = null;
    if (document.activeElement === document.body)
      root.current?.querySelector(selector)?.focus({ preventScroll: true });
  }, [root, stamps]);
  function check(task, dragged = false) {
    const { id } = task;
    if (!task.done && task.date && !dragged && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      clearTimeout(timers.current.get(id));
      setStamps((current) => new Set(current).add(id));
      const selector = '[data-row="' + CSS.escape(id) + '"] .checkbox';
      timers.current.set(
        id,
        setTimeout(() => {
          timers.current.delete(id);
          if (root.current?.querySelector(selector) === document.activeElement)
            restoreFocus.current = selector;
          setStamps((current) => {
            const next = new Set(current);
            next.delete(id);
            return next;
          });
        }, 560),
      );
    }
    toggle(task);
  }
  const finishing = useCallback((task) => task.done && stamps.has(task.id), [stamps]);
  return { check, finishing };
}
