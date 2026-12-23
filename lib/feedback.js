import { useEffect, useLayoutEffect, useRef } from "react";
import { primeSound, sound, soundCount } from "./sound";

const controls =
  "button:enabled, summary, select:enabled, input[type=checkbox]:enabled, input[type=date]:enabled";
const pressTargets = controls + ", label.task-content";

// Corner radius, dark/light paints, timing and easing. All effects are confined to
// the pressed control and release back to its real, possibly selected state.
const shapes = {
  trail: ["24px", "#245538", "#a8d878", 245, "cubic-bezier(.2,.76,.27,1)"],
  tide: ["32px", "#17566a", "#74dbef", 290, "cubic-bezier(.21,.71,.23,1)"],
  lime: ["12px", "#42581b", "#bddc5f", 160, "ease-out"],
  haze: ["18px", "#33457e", "#9dbbff", 320, "cubic-bezier(.3,.72,.24,1)"],
  peach: ["21px", "#7a4026", "#ffce7a", 235, "cubic-bezier(.24,.77,.32,1.05)"],
  cosmic: ["0px", "#464b5c", "#d7def2", 280, "cubic-bezier(.2,.7,.24,1)"],
  radish: ["24px", "#852d29", "#f8c044", 235, "ease-out"],
  apple: ["12px", "#3f5423", "#aabb5d", 175, "ease-out"],
  meadow: ["4px", "#315638", "#c6e3a4", 240, "ease-out"],
  ribbon: ["30px", "#732d60", "#f4a5d8", 260, "ease-out"],
  cutie: ["24px", "#782851", "#ff90ce", 290, "cubic-bezier(.3,.78,.25,1.28)"],
  light: ["3px", "#774115", "#efbd59", 255, "ease-out"],
  nature: ["24px 6px", "#275029", "#c8de69", 280, "cubic-bezier(.25,.77,.32,1.09)"],
};

function cueFor(el) {
  if (el.matches(".scenery,.more,.palette,.ask,.add,.plan-day,.column-empty,.session-title .plain"))
    return "open";
  if (el.matches(".modal header button,.toast button")) return "back";
  if (el.matches(".pin")) return "pin";
  if (el.closest(".days,nav,.mood,.choices,[role=group]") || el.matches("summary,select,input,.done-toggle"))
    return "select";
  return "tap";
}

const shapeFor = (face) => shapes[face.closest("[data-skin]")?.dataset.skin] || shapes.trail;

// The same theme may use dark primary labels and light toolbar labels. Read
// the actual ink, including computed color-mix(in srgb, ...) values.
function pressPaint(face) {
  const [, dark, light] = shapeFor(face);
  const ink = getComputedStyle(face).color;
  const channels = ink.match(/[\d.]+/g);
  if (!channels) return light;
  const [r, g, b] = channels.slice(0, 3).map((channel) => {
    const c = Number(channel) / (ink.startsWith("color(") ? 1 : 255);
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  // These cutoffs keep both ends of the palette at 4.5:1 or better.
  if (luminance < 0.06) return light;
  if (luminance > 0.55) return dark;
  // Muted labels need a wider contrast range than normal ink.
  return luminance < 0.179 ? "#ffffff" : "#000000";
}

const easeOut = "cubic-bezier(.22,.72,.28,1)";

// The strip remounts on a week change. Start the motion after React commits
// the new labels, including changes from Today and the productivity chart.
export function useDateMotion(date, week, onDate) {
  const strip = useRef(null);
  const previous = useRef({ date, week });
  const running = useRef([]);

  function stop() {
    for (const animation of running.current) animation.cancel();
    running.current = [];
  }
  function play(direction, turnWeek) {
    stop();
    const root = strip.current;
    if (!root?.animate || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const selected = root.querySelector('[aria-pressed="true"]');
    const sweep = selected.querySelector(".day-light i");
    const number = selected.querySelector("b");
    const paint = pressPaint(selected);
    running.current.push(
      sweep.animate(
        [
          { transform: "translateX(" + -direction * 100 + "%)", backgroundColor: paint, easing: easeOut },
          { transform: "translateX(0)", backgroundColor: paint, offset: 0.58 },
          { transform: "translateX(0)", backgroundColor: paint, offset: 0.7 },
          { transform: "translateX(" + direction * 100 + "%)", backgroundColor: paint },
        ],
        { id: "day-sweep", duration: 450 },
      ),
      number.animate(
        [
          { transform: "translateX(" + -direction * 4 + "px) scale(.76)", easing: easeOut },
          { transform: "translateY(-1px) scale(1.2)", offset: 0.44, easing: easeOut },
          { transform: "none" },
        ],
        { id: "date-number", duration: 340 },
      ),
    );
    if (!turnWeek) return;
    const numbers = [...root.querySelectorAll("b")];
    if (direction < 0) numbers.reverse();
    numbers.forEach((label, i) => {
      if (label === number) return;
      running.current.push(
        label.animate([{ opacity: 0.45, transform: "translateX(" + direction * 7 + "px)" }, {}], {
          id: "week-turn",
          duration: 230,
          delay: i * 18,
          fill: "backwards",
          easing: easeOut,
        }),
      );
    });
  }

  useLayoutEffect(() => {
    const last = previous.current;
    previous.current = { date, week };
    if (date !== last.date) play(date > last.date ? 1 : -1, week !== last.week);
    return stop;
  }, [date, week]);

  function select(next) {
    if (next === date) play(1, false);
    onDate(next);
  }
  return { strip, select };
}

// Animate the symbol independently of its label. Keep the pointer target in
// place and let the existing pin, check and drag gestures own their state.
function iconFrames(icon) {
  if (icon.matches(".lucide-plus"))
    return [{ transform: "rotate(-90deg) scale(.68)" }, { transform: "none" }];
  if (icon.matches(".lucide-refresh-cw")) return [{ transform: "rotate(-180deg)" }, { transform: "none" }];
  if (icon.matches(".lucide-chevron-left,.lucide-chevron-right")) {
    const dx = icon.matches(".lucide-chevron-left") ? -4 : 4;
    return [{ transform: "translateX(" + dx + "px)" }, { transform: "none" }];
  }
  return [
    { transform: "scale(.74)", easing: easeOut },
    { transform: "translateY(-2px) scale(1.14)", offset: 0.42, easing: easeOut },
    { transform: "none" },
  ];
}

const faceOf = (el) => el.closest(".sort") || el.querySelector("[data-feedback-face]") || el;
const ownsMotion = ".days button,.checkbox,.grip,[data-active]";

// Start on contact so even a control that opens a dialog gets immediate
// feedback. The furthest corner gives wide and round buttons the same timing.
function fillButton(el, pointer) {
  if (!el || el.matches(ownsMotion)) return;
  const face = faceOf(el);
  if (!face.matches("button,summary,.sort,[data-feedback-face]")) return;
  const { left, top, width, height } = face.getBoundingClientRect();
  const x = pointer ? Math.max(0, Math.min(width, pointer.clientX - left)) : width / 2;
  const y = pointer ? Math.max(0, Math.min(height, pointer.clientY - top)) : height / 2;
  const radius = Math.hypot(Math.max(x, width - x), Math.max(y, height - y));
  face.style.setProperty("--press-paint", pressPaint(face));
  face.style.setProperty("--press-origin", x + "px " + y + "px");
  face.style.setProperty("--press-reach", Math.ceil(radius) + "px");
  if (face.hasAttribute("data-filling")) {
    const wave = face.getAnimations({ subtree: true }).find((a) => a.animationName === "press-fill");
    if (wave) wave.currentTime = 0;
  }
  face.setAttribute("data-filling", "");
}
function clearFill(e) {
  if (e.animationName !== "press-fill") return;
  e.target.removeAttribute("data-filling");
  e.target.style.removeProperty("--press-paint");
  e.target.style.removeProperty("--press-origin");
  e.target.style.removeProperty("--press-reach");
}

export function useFeedback() {
  useEffect(() => {
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const canHighlight = window.CSS?.supports("color", "color-mix(in srgb, currentColor 12%, transparent)");
    const presses = new WeakMap();
    const releases = new WeakMap();
    function prepare(e) {
      if (e.type === "keydown" && (e.repeat || !["Enter", " "].includes(e.key))) return;
      if (e.target.closest?.(pressTargets)) primeSound();
      if (e.type === "pointerdown" && e.button === 0 && !reduced.matches)
        fillButton(e.target.closest?.(controls), e);
    }
    function activate(e) {
      const el = e.target.closest?.(controls);
      if (!el) return;
      presses.set(e, { count: soundCount(), cue: cueFor(el) });
      if (reduced.matches || !canHighlight || !el.animate || el.matches(ownsMotion)) return;
      if (e.detail === 0) fillButton(el);
      const face = faceOf(el);
      releases.get(face)?.cancel();
      const [radius, , light, duration, easing] = shapeFor(face);
      // A toggle can reverse its label color in the click handler.
      if (face.matches("[aria-pressed], nav button")) {
        requestAnimationFrame(() => {
          if (face.isConnected && face.hasAttribute("data-filling"))
            face.style.setProperty("--press-paint", pressPaint(face));
        });
      }
      const highlight = "color-mix(in srgb, " + light + " 40%, transparent)";
      const release = face.animate(
        [
          { borderRadius: radius, boxShadow: "inset 0 0 0 1.5px " + highlight },
          { offset: 0.55, borderRadius: radius, boxShadow: "inset 0 0 0 .5px " + highlight },
          {},
        ],
        { duration, easing: "ease-out", id: "control-release" },
      );
      releases.set(face, release);
      const icon = face.querySelector(":scope > :is(svg, .assistant-sticker, .palette-sticker)");
      if (icon && !face.matches(".theme-sample, .done-toggle, .scenery")) {
        releases.get(icon)?.cancel();
        const frames = iconFrames(icon);
        releases.set(
          icon,
          icon.animate(frames, {
            id: "control-icon",
            duration: duration + 90,
            easing: frames.length === 2 ? easing : "linear",
          }),
        );
      }
    }
    function play(e) {
      const press = presses.get(e);
      if (press && press.count === soundCount()) sound(press.cue);
    }
    document.addEventListener("pointerdown", prepare, { passive: true });
    document.addEventListener("animationend", clearFill);
    document.addEventListener("animationcancel", clearFill);
    document.addEventListener("keydown", prepare);
    document.addEventListener("click", activate, true);
    document.addEventListener("click", play);
    return () => {
      document.removeEventListener("pointerdown", prepare);
      document.removeEventListener("animationend", clearFill);
      document.removeEventListener("animationcancel", clearFill);
      document.removeEventListener("keydown", prepare);
      document.removeEventListener("click", activate, true);
      document.removeEventListener("click", play);
    };
  }, []);
}
