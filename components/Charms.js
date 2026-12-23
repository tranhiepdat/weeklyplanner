import { useSkin } from "../lib/skin";

// The outer silhouette reads at label size. A separate moving detail gives
// each enamel charm its own accent, even on a two-line task.
const smile = (
  <g stroke="#592a2d" fill="none" strokeWidth="2.1" className="charm-detail">
    <path d="M11 18v1m10-1v1m-7 2q2 3 4 0" />
  </g>
);
const star = <path d="M16 2 20.5 10.5 30 12 23 19l1.7 10-8.7-4.5L7.3 29 9 19l-7-7 9.5-1.5Z" />;
const sparkle = <path d="M16 2Q18 14 29 16Q18 18 16 30Q14 18 3 16Q14 14 16 2Z" />;
const lotus = (
  <>
    <path d="M16 27Q3 27 2 14q8-1 14 8 5-9 14-8-1 13-14 13Z" fill="#81d2a6" />
    <path d="M16 26Q4 21 8 9q7 2 8 10 2-8 9-10 3 13-9 17Z" fill="#ff8e8c" />
    <path className="charm-detail" d="M16 3q-11 13 0 22Q27 16 16 3Z" fill="#fff1a1" />
  </>
);
const charms = {
  cozy: [
    <g key="fire">
      <path d="M4 20q0-5 6-11l1 6Q17 11 14 2q9 2 10 13l3-4Q35 26 17 30 5 30 4 20Z" />
      <path d="M9 22q1-4 7-9 9 7 7 11-1 5-8 4-7-1-6-6" fill="#ffd768" stroke="none" />
      {smile}
    </g>,
    <g key="star">
      {star}
      {smile}
      <path d="m12 12 3-5" stroke="white" className="charm-detail" />
    </g>,
  ],
  cutie: [
    <g key="wings">
      <path
        className="charm-detail"
        fill="white"
        d="M13 13 1 8q-1 9 6 10-2 5 6 5m6-10 12-5q1 9-6 10 2 5-6 5"
      />
      <path d="M16 29Q1 16 8 9q5-5 8 1 4-6 8-1 7 7-8 20Z" fill="#ff708f" />
      <path d="M16 14v5m0 3v.3" stroke="white" strokeWidth="3" />
    </g>,
    <g key="kitten" stroke="#94275d">
      <path fill="#fff8f8" d="M4 16 5 5 13 10H19L27 5 28 16Q34 29 16 29T4 16Z" />
      <path d="M3 20h4m-4 4 4-1m22-3h-4m4 4-4-1" />
      {smile}
      <g className="charm-detail" fill="#ff77ae">
        <path d="M22 8Q13-1 16 13L22 11Q32 18 29 5Z" />
        <circle r="2" cx="22" cy="9" fill="#fff39a" />
      </g>
    </g>,
  ],
  azure: [
    <g key="bolt" stroke="#193994">
      <path className="charm-detail" d="M16 2 4 19h9l-2 11 17-18H17l5-10Z" fill="#ff6593" />
    </g>,
    <g key="flight" stroke="#163993">
      <path d="M1 10 13 14H19L31 10Q29 19 21 22H10Q3 19 1 10Z" fill="white" />
      <g className="charm-detail" fill="#ffde47">{star}</g>
    </g>,
  ],
  signal: [
    <g key="levels" stroke="#312165" fill="#ff7bc5">
      <rect width="28" height="26" x="2" y="3" rx="8" />
      <path d="M6 16h5l2-6 4 13 3-9 2 2h4" fill="none" strokeWidth="2.5" className="charm-detail" />
    </g>,
    <g key="planet" stroke="#282254">
      <circle cx="16" cy="16" r="11" fill="#ddff62" />
      <ellipse cx="16" cy="16" rx="16" ry="5" transform="rotate(-23 16 16)" fill="none" className="charm-detail" />
      <path d="m12 11 2-1" stroke="white" strokeWidth="3" />
    </g>,
  ],
  dark: [
    <g key="urchin" stroke="#134b64">
      <path d="M16 2 20 9 29 8 25 16 30 23 21 23 16 30 12 23 3 24 7 16 3 9 11 9Z" fill="#ff9677" />
      <path d="M16 10v7m0 4v1" className="charm-detail" stroke="white" strokeWidth="3.6" />
    </g>,
    <g key="shell" stroke="#14597c">
      <path d="M11 27 2 14Q2 4 16 4T30 14L21 27Z" fill="#72e5e9" />
      <path d="m7 10 6 13m3-16v15m9-12-6 13" fill="none" strokeWidth="1.4" />
      <circle cx="16" cy="22" r="6.5" fill="#fffada" />
      <path className="charm-detail" d="M13 22l2-2" stroke="#ffad43" />
    </g>,
  ],
  lunar: [
    <g key="level" stroke="#63333a">
      <rect x="3" y="8" width="26" height="19" rx="5" fill="#fff5bc" />
      <path d="M7 19Q15 7 25 17" fill="none" strokeWidth="3" />
      <path d="M16 23 24 10" stroke="#ea5140" strokeWidth="3" className="charm-detail" />
    </g>,
    <g key="vinyl" stroke="#492841">
      <circle cx="16" cy="16" r="14" fill="#35203a" stroke="#ffcb91" />
      <path d="M6 15Q8 7 14 6M26 17Q25 23 19 26" fill="none" stroke="#8eddcd" className="charm-detail" />
      <circle cx="16" cy="16" r="7" fill="#ff9263" />
      <circle cx="16" cy="16" r="1.5" />
    </g>,
  ],
  cosmic: [
    <g key="lantern" stroke="#8a3127">
      <path d="M11 4h10M11 25h10m-5 0v5" strokeWidth="3.2" />
      <path d="M11 5Q-3 13 11 24H21Q35 13 21 5Z" fill="#f96340" />
      <path d="M14 6Q7 14 14 23m4-17q7 8 0 17" fill="none" stroke="#ffdd87" className="charm-detail" />
    </g>,
    <g key="lotus">{lotus}</g>,
  ],
  koi: [
    <g key="alarm" stroke="#842a23">
      <path d="M7 22 3 7 15 4l14 3-4 15-9 7Z" fill="#dc4138" />
      <path d="M16 9v8m0 4v1" stroke="#fff1de" strokeWidth="4" className="charm-detail" />
    </g>,
    <g key="summit" stroke="#16455d">
      <path d="M1 26 14 4 20 15 24 10 31 26Z" fill="#65bbd5" />
      <path d="M8 15 14 4 20 15l-6-3Z" fill="white" className="charm-detail" />
      <path d="M14 5V1h9l-2 3 2 2H14" fill="#ed5f48" strokeWidth="1.5" />
    </g>,
  ],
  nature: [
    <g key="beetle">
      <path d="m10 3 5 6m7-6-5 6" fill="none" />
      <circle cx="16" cy="10" r="6" fill="#433537" />
      <ellipse cx="16" cy="19" rx="12" ry="11" />
      <path d="M16 9v20" />
      <g className="charm-detail" fill="#392e31">
        <circle cx="10" cy="16" r="2" />
        <circle cx="22" cy="16" r="2" />
        <circle cx="12" cy="23" r="2" />
        <circle cx="20" cy="23" r="2" />
      </g>
    </g>,
    <g key="acorn" stroke="#594528">
      <path d="M6 13h20Q26 25 16 30 6 25 6 13Z" />
      <path fill="#c97e3c" d="M16 7Q28 7 28 16H4Q4 7 16 7Z" />
      <path className="charm-detail" fill="#91ce70" d="M16 7Q19 0 29 3 26 10 16 7Z" />
      <path stroke="#fffad0" d="m10 20 3 4" />
    </g>,
  ],
  light: [
    <g key="candle" stroke="#853b27">
      <path d="M10 13h12v15H10Z" fill="#fff3cf" />
      <path d="M7 28h18M16 11v6" />
      <path className="charm-detail" d="M16 14C4 10 17 5 16 1c6 5 10 10 0 13Z" fill="#ff8c3c" />
    </g>,
    <g key="seal" stroke="#78472a">
      <path d="M10 17 6 30l10-5 10 5-4-13Z" fill="#d35b66" />
      <circle cx="16" cy="13" r="11" />
      <g className="charm-detail" fill="#fffad5">
        <g transform="translate(7 4) scale(.56)">{sparkle}</g>
      </g>
    </g>,
  ],
};

export function Charm({ urgent = false }) {
  const theme = useSkin();
  return (
    <svg
      viewBox="0 0 32 32"
      width="20"
      height="20"
      aria-hidden="true"
      className="charm"
      data-charm={theme + (urgent ? "-urgent" : "-important")}
      stroke={urgent ? "#7d3033" : "#845127"}
      strokeWidth="1.85"
      strokeLinecap="round"
      strokeLinejoin="round"
      fill={urgent ? "#fc6241" : "#ffda54"}
    >
      {charms[theme][urgent ? 0 : 1]}
    </svg>
  );
}

// Only mounted for the short interval between a check and its move.
export function FinishSeal() {
  return (
    <span className="finish-seal" aria-hidden="true">
      <i className="ink-fill" />
      <i className="ink-sheen" />
      <span className="seal-medal">
        <svg className="seal-lines" viewBox="0 0 56 56" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="28" cy="28" r="25" pathLength="100" />
          <circle cx="28" cy="28" r="21" strokeWidth="1" strokeDasharray="2 4" />
        </svg>
        <Charm />
      </span>
    </span>
  );
}
