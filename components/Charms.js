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
    <g key="bun">
      <path fill="#fff8f8" d="M8 13C-1 1 10-3 14 11h4C22-3 33 1 24 13Q37 29 16 29T8 13Z" />
      {smile}
      <g transform="translate(23 11) scale(.48) translate(-16 -16)">{star}</g>
    </g>,
  ],
  dark: [
    <g key="charge">
      <path d="M13 2h14L17 14h10L8 31l5-13H4Z" stroke="#213289" fill="#ffae2e" />
      <path className="charm-detail" d="m16 6-6 9h8" fill="none" stroke="#fff9ba" />
    </g>,
    <g key="target" stroke="#152e90">
      <path fill="#73d4ff" d="M16 2 30 16 16 30 2 16Z" />
      <path className="charm-detail" d="M16 7 25 16 16 25 7 16Z" />
      <circle cx="16" cy="16" r="3" fill="white" />
    </g>,
  ],
  lunar: [
    <g key="invader" strokeWidth="1.6">
      <path d="M7 3h4v5h10V3h4v6h3v4h3v12h-4v-5h-3v6H8v-6H5v5H1V13h3V9h3Z" fill="#ff75a5" />
      <path d="M8 13h5v5H8zm11 0h5v5h-5Z" fill="#271643" className="charm-detail" />
      <path d="M4 27h5v3H4zm19 0h5v3h-5Z" />
    </g>,
    <g key="gem" stroke="#38206c">
      <path fill="#65f6ed" d="M8 5h16l7 9-15 15L1 14Z" />
      <path fill="#bf9bfc" d="M1 14h30L16 29Z" />
      <path d="M10 14 16 5l6 9-6 15Z" fill="#ffea85" />
      <path className="charm-detail" d="m5 13 5-5" stroke="#fff" />
    </g>,
  ],
  cosmic: [
    <g key="comet">
      <path d="M6 10 29 2 26 9l4 1-9 14Z" fill="#ffb744" />
      <circle cx="12" cy="20" r="10" fill="#fa7568" />
      <path d="m17 9 9-4M6 20q0-5 6-6" fill="none" stroke="#fff4b1" className="charm-detail" />
    </g>,
    <g key="orbit">
      <circle cx="16" cy="16" r="11" fill="#7869bf" />
      {sparkle}
      <path className="charm-detail" d="M2 12q-3 7 14 10t14-6" stroke="#473c79" fill="none" />
    </g>,
  ],
  koi: [
    <g key="fish" stroke="#73372d">
      <path className="charm-detail" d="M21 16q7-2 9-11l-7 1-5-4q-4 7 3 14Z" fill="#ffb574" />
      <path d="M22 12Q4 7 3 27q16 4 19-15Z" fill="#fff9e6" />
      <path d="M5 20q2-7 11-7l1 5-7 4Z" stroke="none" />
      <circle cx="9" cy="24" r="1.1" fill="#391f30" />
    </g>,
    <g key="lotus">{lotus}</g>,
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
