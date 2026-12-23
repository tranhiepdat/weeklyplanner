import {
  Sunrise,
  Sun,
  MoonStar,
  Award,
  Trophy,
  Sunset,
  Coffee,
  Waves,
  Disc3,
  Medal,
  Mountain,
} from "lucide-react";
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
const badges = [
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
const lineArt = [Sunrise, Sun, MoonStar, Award];
const studio = [Sunrise, Disc3, MoonStar, Trophy];
const reef = [Sunrise, Waves, MoonStar, Medal];
const rail = [Sunrise, Mountain, Sunset, Medal];
const river = [Sun, Coffee, MoonStar, Medal];
const garden = [Sunrise, Coffee, MoonStar, Award];
export function SessionBadge({ slot }) {
  const theme = useSkin();
  if (illustrated(theme)) {
    const icons = { dark: reef, lunar: studio, cosmic: river, nature: garden, koi: rail };
    const Icon = (icons[theme] || lineArt)[slot];
    return (
      <Icon
        className="session-badge line-badge"
        aria-hidden="true"
        data-slot={slot}
        size={36}
        strokeWidth={theme === "koi" ? 2.2 : 1.7}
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
      {badges[slot]}
    </svg>
  );
}
