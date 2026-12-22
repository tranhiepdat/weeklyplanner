import { useEffect } from "react";
import { sound, soundCount } from "./sound";

const controls =
  "button:enabled, summary, select:enabled, input[type=checkbox]:enabled, input[type=date]:enabled";

function cueFor(el) {
  if (el.closest(".days,nav,.mood,.choices,[role=group]") || el.matches("summary,select,input,.done-toggle"))
    return "select";
  if (el.matches(".pin")) return "pin";
  if (el.matches(".modal header button,.toast button")) return "back";
  if (el.matches(".more,.palette,.ask,.add,.task-content,.plan-day,.column-empty,.session-title .plain"))
    return "open";
  return "tap";
}

// Effects live outside React's render loop. Keep them in the top layer while a
// dialog is open, and cap both their lifetime and their total count.
export function useFeedback() {
  useEffect(() => {
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const live = new Map();
    const pending = new WeakMap();
    const skin = () => document.documentElement.dataset.skin || "cozy";
    function remove(el) {
      clearTimeout(live.get(el));
      live.delete(el);
      el.remove();
    }
    function clear() {
      for (const el of live.keys()) remove(el);
    }
    function spawn(parent, kind, theme, x, y, cue) {
      if (reduced.matches) return;
      const shift = kind === "shift";
      const hover = kind === "hover";
      const count = shift ? 9 : hover ? 2 : cue === "tap" ? 4 : 6;
      const el = document.createElement("span");
      el.className = "fx-" + kind;
      el.dataset.skin = theme;
      el.dataset.cue = cue;
      el.setAttribute("aria-hidden", "true");
      if (!shift) {
        el.style.left = x + "px";
        el.style.top = y + "px";
      }
      for (let n = 0; n < count; n++) {
        const part = document.createElement("i");
        const angle = (((360 * n) / count + 18) * Math.PI) / 180;
        const distance = n % 2 ? 25 : 36;
        part.style.setProperty(
          "--x",
          shift
            ? ((n + 0.5) * 100) / count + "vw"
            : hover
              ? (n ? 6 : -8) + "px"
              : Math.cos(angle) * distance + "px",
        );
        part.style.setProperty("--y", (hover ? -10 - 7 * n : Math.sin(angle) * distance - 8) + "px");
        part.style.setProperty("--delay", n * (shift ? 19 : 12) + "ms");
        el.appendChild(part);
      }
      if (live.size >= 7) remove(live.keys().next().value);
      parent.appendChild(el);
      live.set(
        el,
        setTimeout(() => remove(el), shift ? 950 : hover ? 400 : 740),
      );
    }
    function click(e) {
      const el = e.target.closest?.(controls);
      if (!el) return;
      const cue = cueFor(el);
      pending.set(e, { count: soundCount(), cue });
      if (reduced.matches) return;
      const rect = e.detail ? null : el.getBoundingClientRect();
      const x = rect ? rect.x + rect.width / 2 : e.clientX;
      const y = rect ? rect.y + rect.height / 2 : e.clientY;
      spawn(el.closest("dialog") || document.body, "burst", skin(), x, y, cue);
      if (el.matches(".theme-sample")) spawn(document.body, "shift", el.dataset.skin, x, y, "theme");
    }
    // Explicit completion, undo and navigation sounds take precedence.
    function play(e) {
      const press = pending.get(e);
      if (press && press.count === soundCount()) sound(press.cue);
    }
    function hover(e) {
      if (e.pointerType !== "mouse" || e.buttons) return;
      const el = e.target.closest?.(controls + ",label.task-content");
      if (!el || el.contains(e.relatedTarget) || el.matches(".grip,[data-active]")) return;
      sound("hover");
      if (reduced.matches) return;
      const r = el.getBoundingClientRect();
      spawn(
        el.closest("dialog") || document.body,
        "hover",
        el.dataset.skin || skin(),
        r.right - 11,
        r.top + 8,
        "hover",
      );
    }
    document.addEventListener("click", click, true);
    document.addEventListener("click", play);
    document.addEventListener("pointerover", hover);
    reduced.addEventListener("change", clear);
    return () => {
      document.removeEventListener("click", click, true);
      document.removeEventListener("click", play);
      document.removeEventListener("pointerover", hover);
      reduced.removeEventListener("change", clear);
      clear();
    };
  }, []);
}
