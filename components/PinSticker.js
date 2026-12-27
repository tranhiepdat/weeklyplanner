import { isWellbeing, useSkin } from "../lib/skin";
// The pin head stays recognizable while the charm changes with the task.
// All geometry is in the same 40×40 viewBox for crisp rendering at toolbar size.
const decals = {
  work: (
    <>
      <path d="M12 15v-3q0-4 5-4h6q5 0 5 4v3" fill="none" stroke="currentColor" strokeWidth="3.2" />
      <rect x="3" y="13" width="33" height="23" rx="5" />
      <path fill="#a9e7ff" d="M3 18q0-5 5-5h23q5 0 5 5v4l-16 4-17-4Z" />
      <rect x="16" y="22" width="7" height="7" rx="1.4" fill="#ffde63" />
    </>
  ),
  parttime: (
    <>
      <rect x="5" y="9" width="29" height="23" rx="3.8" />
      <rect x="9" y="13" width="21" height="15" rx="2" fill="#ebdeff" strokeWidth="1.2" />
      <path d="M3 30h33q0 6-5 6H8q-5 0-5-6Z" fill="#bbaeef" />
    </>
  ),
  freelance: (
    <>
      <path d="M20 5C10 5 3 12 3 22s9 16 18 14c6-1 6-5 4-8-2-4 0-6 5-6 10 0 7-17-10-17Z" />
      <g stroke="none">
        <circle cx="11" cy="16" r="3.3" fill="#fff1a1" />
        <circle cx="19.5" cy="12" r="3.3" fill="#ff92ad" />
        <circle cx="28" cy="15" r="3.3" fill="#b7e4ff" />
        <circle cx="13.5" cy="26.5" r="3.7" fill="#fff" />
      </g>
    </>
  ),
  health: (
    <>
      <path d="M20 36Q-3 22 6 11q7-7 14 1 8-8 14 0 8 10-14 24Z" />
      <path stroke="#fff" strokeWidth="3" fill="none" d="M9 22h6l3-7 4 13 3-6h5" />
    </>
  ),
  chore: (
    <>
      <path d="M4 19q-2 0 2-5l6-5 24 8-5 17q-1 3-6 2L6 30q-4-1-3-5Z" fill="#ffdf70" />
      <path d="M3 22l29 9 2-7L5 15Z" />
      <path d="M5 16a6 6 0 0 1 7-8q6-8 13 1 9-1 9 8 1 6-6 6-8-6-13-5-7 3-10-2Z" fill="#dcf8ff" />
      <circle cx="11" cy="5" r="3" fill="#fff" />
    </>
  ),
  family: (
    <>
      <path d="M7 15v17q0 3 4 3h17q4 0 4-3V15L20 6Z" fill="#fff0ca" />
      <path d="m3 17 15-12q2-2 4 0l14 12-4 4L20 11 7 21Z" />
      <path fill="#fe6b7a" d="M20 31q-10-7-5-10 3-2 5 1 2-3 5-1 5 3-5 10Z" strokeWidth="1.3" />
    </>
  ),
  entertainment: (
    <>
      <path d="M4 21q2-13 10-10 5 2 10 0 9-3 12 10 3 13-3 14-3 0-7-6H13q-4 6-7 6-6-1-2-14Z" />
      <path d="M9 20h8m-4-4v8" fill="none" stroke="#fff" strokeWidth="3.3" />
      <circle cx="25" cy="22" r="2.4" fill="#ffdf65" />
      <circle cx="30" cy="17" r="2.4" fill="#ff8fa4" />
    </>
  ),
  vacation: (
    <>
      <path d="M3 35q3-8 16-8t16 8Z" fill="#ffdf74" />
      <path d="M20 30q5-9-1-17" fill="none" stroke="#975832" strokeWidth="4" />
      <path d="M19 11q-6-7-13-4l5 4q-7 0-9 10l11-6q-4 6-1 9l8-10 13 8q-1-9-9-10l8-5q-9-4-13 4Z" />
    </>
  ),
  neutral: (
    <>
      <rect x="6" y="9" width="27" height="27" rx="5" fill="#ffe983" />
      <path d="M12 17h14m-14 6h10m-10 6h6" fill="none" stroke="currentColor" />
    </>
  ),
};

const signs = {
  work: "M11 16h18v12H11ZM16 16v-4h8v4M11 20l9 2 9-2",
  parttime: "M12 14h16v11H12ZM9 28h22M16 18h6",
  freelance: "M11 29l3-13 10-3 4 4-3 10ZM11 29l7-7M22 20a2 2 0 1 1-4 0 2 2 0 1 1 4 0ZM24 13l3-3 4 4-3 3",
  health: "M20 29C1 17 15 8 20 16 25 8 39 17 20 29Z",
  chore: "M28 12l-9 9M11 24l5-6 6 6-4 5-8-1Z",
  family: "M10 20l10-9 10 9M13 18v10h14V18M20 28v-6",
  entertainment: "M15 12l13 8-13 8Z",
  vacation: "M9 27l8-14 6 10 3-5 5 9Z",
  neutral: "M12 14h16m-16 6h13m-13 6h8",
};

function CosmicPin({ type, badge }) {
  return (
    <svg width="35" height="35" viewBox="0 0 40 40" fill="none">
      <circle cx="20" cy="20" r="18" fill="#0a0c2280" stroke="#fff" strokeOpacity=".8" strokeWidth="1.2" />
      <circle cx="8" cy="33" r="1.7" fill="var(--type)" />
      <path
        d={signs[type] || signs.neutral}
        stroke="#fff"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {!badge && (
        <path
          className="tack"
          fill="#fff"
          stroke="#0a0c22"
          d="M31 0Q32 7 40 8Q32 9 31 17Q30 9 22 8Q30 7 31 0Z"
        />
      )}
    </svg>
  );
}

export function PinSticker({ type, badge = false }) {
  const theme = useSkin();
  const flat = isWellbeing(theme) || ["radish", "apple", "meadow"].includes(theme);
  return (
    <span
      aria-hidden="true"
      className={badge ? "task-badge" : "pin-sticker"}
      data-theme={theme}
      data-type={type}
    >
      {theme === "cosmic" ? (
        <CosmicPin type={type} badge={badge} />
      ) : (
        <svg
          width="35"
          height="35"
          viewBox="0 0 40 40"
          color={flat ? "#763431" : "#422941"}
          stroke={flat ? "none" : "currentColor"}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="var(--type)"
          strokeWidth="2.25"
        >
          {decals[type] || decals.neutral}
          {type === "parttime" &&
            (flat ? (
              <path d="M13 18H22M13 23H18" fill="none" stroke="var(--type)" strokeWidth="2.6" />
            ) : (
              <path d="M13 20h1m11 0h1m-9 2q2 4 5 0" fill="none" strokeWidth="2.5" />
            ))}
          {!badge && (
            <g transform="translate(32 8) rotate(34)">
              <g className="tack">
                <path d="M0 4V14" fill="none" stroke="currentColor" strokeWidth={flat ? 2 : 3} />
                <path
                  d="M-6-6H6V-3L4-2V3L7 6V7H-7V6L-4 3V-2L-6-3Z"
                  fill={flat ? "#c53634" : "var(--tack,#ed5141)"}
                  strokeWidth="1.8"
                />
                <rect x="-3" y="-4.8" width="5" height="1.7" rx=".85" fill="#fff1c8" stroke="none" />
              </g>
            </g>
          )}
        </svg>
      )}
    </span>
  );
}

// A fixed corner mark stays recognizable even when the orbit is paused.
const petal = "M0-13C3-5 5-3 13 0 5 3 3 5 0 13-3 5-5 3-13 0-5-3-3-5 0-13Z";
const point = "M0-15Q1.5-1.5 13 0Q1.5 1.5 0 15Q-1.5 1.5-13 0Q-1.5-1.5 0-15Z";
const folded = "M0-14 4-4 13 0 4 4 0 14-4 4-13 0-4-4Z";
const stars = {
  trail: { shape: petal, fill: "#266646", core: "#ffe79c" },
  tide: { shape: point, fill: "#147483", core: "#c3fff1" },
  lime: { shape: folded, fill: "#d6fa67", core: "#202419" },
  haze: { shape: point, fill: "#c5d4ff", core: "#4654be" },
  peach: { shape: petal, fill: "#c95438", core: "#ffe698" },
  cosmic: { shape: point, fill: "#fff", core: "#101330" },
  radish: { shape: petal, fill: "#dc4932", core: "#ffdf70" },
  apple: { shape: folded, fill: "#456834", core: "#fff5bd" },
  meadow: { shape: petal, fill: "#506e39", core: "#ffde89" },
  ribbon: { shape: folded, fill: "#ffabe5", core: "#fff4fb", edge: "#853981" },
  cutie: { shape: petal, fill: "#ffda69", core: "#fff7db", edge: "#9c3b61" },
  light: { shape: point, fill: "#b06c21", core: "#fff8d3" },
  nature: { shape: folded, fill: "#286749", core: "#d0ed95" },
};

export function PinStar() {
  const theme = useSkin();
  const { shape, fill, core, edge } = stars[theme] || stars.trail;
  return (
    <svg
      className="pin-star"
      viewBox="-16 -16 32 32"
      width="24"
      height="24"
      focusable="false"
      aria-hidden="true"
    >
      <path d={shape} fill={fill} stroke={edge} strokeWidth="2" strokeLinejoin="round" />
      <path d="M0-5Q1-1 4 0Q1 1 0 5Q-1 1-4 0Q-1-1 0-5" fill={core} />
    </svg>
  );
}
