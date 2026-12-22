import { useEffect } from "react";
import { primeSound, sound, soundCount } from "./sound";

const controls =
  "button:enabled, summary, select:enabled, input[type=checkbox]:enabled, input[type=date]:enabled";

function cueFor(el) {
  if (el.matches(".more,.palette,.ask,.add,.plan-day,.column-empty,.session-title .plain")) return "open";
  if (el.matches(".modal header button,.toast button")) return "back";
  if (el.matches(".pin")) return "pin";
  if (el.closest(".days,nav,.mood,.choices,[role=group]") || el.matches("summary,select,input,.done-toggle"))
    return "select";
  return "tap";
}

// A press changes the control itself. Only the active control gets a release
// animation. No overlay nodes, root-level layout reads or pointer-move handlers.
export function useFeedback() {
  useEffect(() => {
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const canHighlight = window.CSS?.supports("color", "color-mix(in srgb, currentColor 12%, transparent)");
    const presses = new WeakMap();
    const releases = new WeakMap();
    function prepare(e) {
      if (e.type === "keydown" && (e.repeat || !["Enter", " "].includes(e.key))) return;
      if (e.target.closest?.(controls + ",label.task-content")) primeSound();
    }
    function activate(e) {
      const el = e.target.closest?.(controls);
      if (!el) return;
      presses.set(e, { count: soundCount(), cue: cueFor(el) });
      if (
        reduced.matches ||
        !canHighlight ||
        !el.animate ||
        !el.matches("button:not(.grip,.checkbox,.task-content,[data-active])")
      )
        return;
      releases.get(el)?.cancel();
      // Return smoothly to the actual CSS shape, including the new selected state.
      const release = el.animate(
        [
          {
            borderRadius: "18px",
            scale: ".982",
            boxShadow: "inset 0 0 0 100px color-mix(in srgb, currentColor 12%, transparent)",
          },
          {
            offset: 0.58,
            scale: "1",
            boxShadow: "inset 0 0 0 1px color-mix(in srgb, currentColor 18%, transparent)",
          },
          {},
        ],
        { duration: 240, easing: "cubic-bezier(.2,.64,.32,1)", id: "control-release" },
      );
      releases.set(el, release);
    }
    // If React already played a task-specific cue, do not layer a second tap.
    function play(e) {
      const press = presses.get(e);
      if (press && press.count === soundCount()) sound(press.cue);
    }
    document.addEventListener("pointerdown", prepare, { passive: true });
    document.addEventListener("keydown", prepare);
    document.addEventListener("click", activate, true);
    document.addEventListener("click", play);
    return () => {
      document.removeEventListener("pointerdown", prepare);
      document.removeEventListener("keydown", prepare);
      document.removeEventListener("click", activate, true);
      document.removeEventListener("click", play);
    };
  }, []);
}
