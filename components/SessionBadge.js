import { Sunrise, Sun, MoonStar, Award, Coffee, FolderOpen } from "lucide-react";
import { useSkin, illustrated } from "../lib/skin";

// Small inline illustrations allow the steam, rays and glints to move independently.
const glint = <path fill="#fff4aa" strokeWidth="1.3" d="M0-7Q1-1 6 0Q1 1 0 7Q-1 1-6 0Q-1-1 0-7Z" />;
function Face({ x, y }) {
  return (
    <g transform={"translate(" + x + " " + y + ")"} stroke="none" fill="#63392c">
      <ellipse cx="-4" rx="1.3" ry="2" />
      <ellipse cx="4" rx="1.3" ry="2" />
      <path d="M-1.6 2Q0 5 1.6 2" stroke="#63392c" strokeWidth="1.25" fill="none" />
      <ellipse cx="-7" cy="2" rx="2" ry="1.4" fill="#fb855f" />
      <ellipse cx="7" cy="2" rx="2" ry="1.4" fill="#fb855f" />
    </g>
  );
}
// The picnic uses the same solid shapes as the apple and paw prints on the banner.
const picnic = [
  <g key="apple" transform="rotate(-11 24 24)">
    <path fill="#d44a46" d="M24 14C46 3 49 35 32 42Q28 44 24 42C7 49-4 15 13 13Q18 11 24 14Z" />
    <path fill="#712e2b" d="M22 15Q20 6 28 2Q32 2 30 5Q24 8 25 16Z" />
    <path className="rays" fill="#91b634" d="M23 14Q13 16 8 5Q17 2 23 14Z" />
  </g>,
  <g key="cup">
    <path
      className="steam"
      fill="#a86941"
      d="M16 15C6 11 19 5 15 2C24 6 11 11 16 15M24 14C17 11 28 8 24 4C33 9 21 11 24 14"
    />
    <path fill="#cf5344" fillRule="evenodd" d="M30 18C51 10 48 35 30 35ZM32 22V31C43 30 46 17 32 22Z" />
    <path fill="#d44a46" d="M5 17H35Q35 39 24 40H16Q5 39 5 17Z" />
    <path fill="#ffedbc" d="M20 34C7 25 17 20 20 25C25 19 32 26 20 34Z" />
  </g>,
  <g key="moon">
    <path fill="#f7b444" d="M27 5A19 19 0 1 0 42 30C26 38 15 17 27 5Z" />
    <path
      className="star-glint"
      fill="#df6842"
      d="M36 8Q38 8 39 13Q48 13 41 18Q43 26 36 21Q29 26 31 18Q24 13 33 13Q34 8 36 8Z"
    />
  </g>,
  <g key="paw" transform="rotate(-13 24 24)" fill="#c74340">
    <ellipse cx="8" cy="21" rx="4.3" ry="6" transform="rotate(-20 8 21)" />
    <ellipse cx="18" cy="12" rx="4.5" ry="6.5" />
    <ellipse cx="30" cy="12" rx="4.5" ry="6.5" />
    <ellipse cx="40" cy="21" rx="4.3" ry="6" transform="rotate(20 40 21)" />
    <path d="M24 21C33 21 43 38 34 41C29 43 28 40 24 40C20 40 19 43 14 41C5 38 15 21 24 21Z" />
    <path className="star-glint" fill="#fff3d1" d="M17 32L20 30L23 33L29 26L32 29L23 38Z" />
  </g>,
];
const stationery = [
  <g key="sun" stroke="#ac5e25">
    <g className="rays" stroke="#f4a12e" strokeWidth="3.4">
      {Array.from({ length: 10 }, (_, i) => (
        <path key={i} transform={"rotate(" + i * 36 + " 23 21)"} d="M23 3v3" />
      ))}
    </g>
    <circle cx="23" cy="21" r="12.6" fill="#ffbb39" />
    <circle cx="22" cy="19.6" r="10.5" fill="#ffe579" stroke="none" />
    <path d="M15 17q2-5 7-5" fill="none" stroke="#fff" />
    <Face x={23} y={20} />
    <path d="M23 41c-8 0-7-9 0-9q4-10 13-4c5-1 7 3 6 6 6 3 1 8-3 7Z" fill="#fffefa" stroke="#c39159" />
    <path d="M24 38h15" stroke="#ffe8bc" />
  </g>,
  <g key="coffee" stroke="#83452d">
    <g className="steam" fill="none" stroke="#a8785b">
      <path d="M15 14q-5-2 0-6" />
      <path d="M23 12q5-3 0-8" />
      <path d="M30 14q-4-2 0-6" />
    </g>
    <ellipse cx="22" cy="39" rx="18" ry="3.5" fill="#d69961" />
    <path d="M33 20q12-3 11 5t-13 8l2-4q9-1 7-5l-6 1" fill="#ffdfac" />
    <path d="M8 19h28q1 20-14 20T8 19Z" fill="#ffc474" />
    <path d="M9 19h24q-2 17-12 17T9 19Z" stroke="none" fill="#fff1cd" />
    <ellipse cx="22" cy="19" rx="14" ry="4.5" fill="#fff" />
    <ellipse cx="22" cy="19.5" rx="10" ry="2.6" stroke="none" fill="#9c5035" />
    <path d="M18 19Q19 17 22 19Q27 16 26 19L22 21Z" stroke="none" fill="#fff7e2" />
    <Face x={21} y={28} />
  </g>,
  <g key="moon" stroke="#665295">
    <path d="M28 6A18 18 0 1 0 41 30Q19 31 28 6" fill="#f9bd4a" />
    <path d="M26 7A16 16 0 0 0 15 34Q27 42 38 31Q18 30 26 7" stroke="none" fill="#ffe998" />
    <path d="M11 24q-1-7 6-11" stroke="#fff" fill="none" />
    <Face x={21} y={28} />
    <g transform="translate(36 14)">
      <g className="star-glint">{glint}</g>
    </g>
    <g transform="translate(43 23) scale(.5)">{glint}</g>
    <path d="M12 36Q6 28 4 36q-4 5 4 5h11q5-6-7-5" fill="#eddfff" />
  </g>,
  <g key="trophy" stroke="#9b6222">
    <path d="M12 12H4q0 12 12 13m20-13h8q0 12-12 13" fill="none" strokeWidth="3.6" />
    <path d="M22 27q1 9-7 10h18q-8 0-7-10Z" fill="#f2aa25" />
    <path d="M11 9h26q-1 21-13 21T11 9" fill="#ffbe2e" />
    <path d="M14 11h17q0 16-8 16t-9-16" fill="#ffe778" stroke="none" />
    <rect x="9" y="6" width="30" height="5" rx="2.5" fill="#fff192" />
    <path
      d="M24 13l2 4 5 1-4 3 1 5-4-3-4 3 1-5-4-3 5-1Z"
      fill="#fff9e3"
      stroke="#e28722"
      strokeWidth="1.25"
    />
    <rect x="12" y="36" width="24" height="6" rx="2" fill="#cf8853" />
    <path d="M19 39h10" stroke="#fff48a" />
    <g transform="translate(38 9)">
      <g className="star-glint">{glint}</g>
    </g>
  </g>,
];
const poleStar = (
  <path
    className="star-glint"
    d="M0-7Q.4-.5 5 0Q.4.5 0 7Q-.4.5-5 0Q-.4-.5 0-7"
    fill="#fff"
    stroke="none"
  />
);
const cosmic = [
  <g key="dawn">
    <path d="M3 28Q20 21 37 28M12 25a8.5 8.5 0 1 1 16 0" />
    <path d="m5 12 3 2M3 20h3M35 12l-3 2m5 6h-3" />
    <g transform="translate(20 8)">{poleStar}</g>
  </g>,
  <g key="zenith">
    <circle cx="20" cy="20" r="8" />
    <circle cx="20" cy="20" r="13" strokeDasharray="1 4.105" strokeWidth=".75" />
    <path
      className="rays"
      strokeWidth="1"
      d="M2 20h7m22 0h7M20 2v7m0 22v7M8 8l4 4m16 16 4 4m-24 0 4-4m16-16 4-4"
    />
    <g transform="translate(20 20)">{poleStar}</g>
  </g>,
  <g key="night">
    <path d="M18 5a15 15 0 1 0 17 19A13 13 0 0 1 18 5Z" />
    <g transform="translate(27 12)">{poleStar}</g>
    <circle cx="35" cy="6" r="1.25" fill="currentColor" stroke="none" />
  </g>,
  <g key="complete">
    <circle cx="20" cy="20" r="14" />
    <path d="M13 20l5 5 9-10" strokeWidth="2" />
    <path d="M6 21C-8 42 38 27 38 14Q38 10 31 11" strokeWidth=".9" />
    <g transform="translate(30 9)">{poleStar}</g>
  </g>,
];
const lineArt = [Sunrise, Sun, MoonStar, Award];
const garden = [Sunrise, Coffee, MoonStar, Award];
const icons = {
  nature: garden,
  apple: [Sunrise, FolderOpen, MoonStar, Award],
  meadow: garden,
};
export function SessionBadge({ slot }) {
  const theme = useSkin();
  if (theme === "cosmic") {
    return (
      <svg
        className="session-badge line-badge"
        aria-hidden="true"
        data-slot={slot}
        width="36"
        height="36"
        viewBox="0 0 40 40"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <g stroke="#fff" strokeOpacity=".9">{cosmic[slot]}</g>
      </svg>
    );
  }
  if (illustrated(theme)) {
    const Icon = (icons[theme] || lineArt)[slot];
    return (
      <Icon
        className="session-badge line-badge"
        aria-hidden="true"
        data-slot={slot}
        size={36}
        strokeWidth={1.7}
      />
    );
  }
  return (
    <svg
      aria-hidden="true"
      className="session-badge"
      data-slot={slot}
      width="43"
      height="43"
      viewBox="0 0 48 48"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {(theme === "radish" ? picnic : stationery)[slot]}
    </svg>
  );
}
