import { useEffect } from "react";
import { primeSound, sound, soundCount } from "./sound";

const controls =
  "button:enabled, summary, select:enabled, input[type=checkbox]:enabled, input[type=date]:enabled";
const hoverTargets = controls + ", label.task-content";

// Radius, compression, highlight, timing and easing. All effects are confined to
// the pressed control and release back to its real, possibly selected state.
const shapes = {
  trail: ["24px", ".98 .945", "#a8d878", 245, "cubic-bezier(.2,.76,.27,1)"],
  tide: ["32px", ".975 .96", "#74dbef", 290, "cubic-bezier(.21,.71,.23,1)"],
  lime: ["12px", ".965 .945", "#bddc5f", 160, "ease-out"],
  haze: ["18px", ".985 .975", "#9dbbff", 320, "cubic-bezier(.3,.72,.24,1)"],
  peach: ["21px", "1 .945", "#ffce7a", 235, "cubic-bezier(.24,.77,.32,1.05)"],
  aura: ["26px", ".98 .955", "#c6acff", 275, "cubic-bezier(.2,.67,.28,1)"],
  radish: ["24px", ".96 .94", "#f8c044", 235, "ease-out"],
  apple: ["12px", ".98 .93", "#aabb5d", 175, "ease-out"],
  meadow: ["4px", ".98", "#c6e3a4", 240, "ease-out"],
  ribbon: ["30px", "1.01 .94", "#f4a5d8", 260, "ease-out"],
  radar: ["5px", ".97", "#c8ff45", 165, "ease-out"],
  flight: ["10px", ".97 .93", "#82c3ff", 190, "ease-out"],
  azure: ["25px", ".97 .91", "#80ddff", 205, "ease-out"],
  signal: ["5px 16px", ".94 1", "#c9fb65", 195, "ease-out"],
  cozy: ["18px 12px", ".955 .94", "#ffb549", 265, "cubic-bezier(.2,.76,.28,1.12)"],
  cutie: ["24px", "1.02 .9", "#ff83ce", 290, "cubic-bezier(.3,.78,.25,1.28)"],
  dark: ["2px 12px", ".94 1", "#65ebff", 195, "cubic-bezier(.08,.81,.16,1)"],
  cosmic: ["24px", ".96", "#ffd991", 285, "ease-out"],
  koi: ["24px 5px", ".95 .98", "#64ddcb", 290, "cubic-bezier(.22,.55,.28,1)"],
  lunar: ["1px", ".965 .91", "#99fcff", 210, "steps(7,end)"],
  light: ["3px", ".985 .95", "#efbd59", 255, "ease-out"],
  nature: ["24px 6px", ".95 .98", "#c8de69", 280, "cubic-bezier(.25,.77,.32,1.09)"],
};

function cueFor(el) {
  if (el.matches(".scenery,.more,.palette,.ask,.add,.plan-day,.column-empty,.session-title .plain")) return "open";
  if (el.matches(".modal header button,.toast button")) return "back";
  if (el.matches(".pin")) return "pin";
  if (el.closest(".days,nav,.mood,.choices,[role=group]") || el.matches("summary,select,input,.done-toggle"))
    return "select";
  return "tap";
}

export function useFeedback() {
  useEffect(() => {
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const canHighlight = window.CSS?.supports("color", "color-mix(in srgb, currentColor 12%, transparent)");
    const presses = new WeakMap();
    const releases = new WeakMap();
    let unlocked = navigator.userActivation?.hasBeenActive ?? false;
    function prepare(e) {
      if (e.type === "keydown" && (e.repeat || !["Enter", " "].includes(e.key))) return;
      if (e.target.closest?.(hoverTargets)) {
        unlocked = true;
        primeSound();
      }
    }
    function hover(e) {
      if (
        !unlocked ||
        e.pointerType !== "mouse" ||
        e.buttons ||
        document.documentElement.dataset.hoverSound === "off"
      )
        return;
      const target = e.target.closest?.(hoverTargets);
      if (!target || target.contains(e.relatedTarget) || target.control?.disabled) return;
      sound("hover", target.closest(".theme-option")?.dataset.skin);
    }
    function activate(e) {
      const el = e.target.closest?.(controls);
      if (!el) return;
      presses.set(e, { count: soundCount(), cue: cueFor(el) });
      if (reduced.matches || !canHighlight || !el.animate || el.matches(".checkbox,.grip,[data-active]"))
        return;
      const face = el.closest(".sort") || el.querySelector("[data-feedback-face]") || el;
      releases.get(face)?.cancel();
      const key = face.closest("[data-skin]")?.dataset.skin;
      const [radius, scale, light, duration, easing] = shapes[key] || shapes.cozy;
      const highlight = "color-mix(in srgb, " + light + " 46%, transparent)";
      const release = face.animate(
        [
          { borderRadius: radius, scale, boxShadow: "inset 0 0 0 90px " + highlight },
          { offset: 0.54, scale: "1", boxShadow: "inset 0 0 0 2px " + highlight },
          {},
        ],
        { duration, easing, id: "control-release" },
      );
      releases.set(face, release);
    }
    function play(e) {
      const press = presses.get(e);
      if (press && press.count === soundCount()) sound(press.cue);
    }
    document.addEventListener("pointerdown", prepare, { passive: true });
    document.addEventListener("pointerover", hover, { passive: true });
    document.addEventListener("keydown", prepare);
    document.addEventListener("click", activate, true);
    document.addEventListener("click", play);
    return () => {
      document.removeEventListener("pointerdown", prepare);
      document.removeEventListener("pointerover", hover);
      document.removeEventListener("keydown", prepare);
      document.removeEventListener("click", activate, true);
      document.removeEventListener("click", play);
    };
  }, []);
}
