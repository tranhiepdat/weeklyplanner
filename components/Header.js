import { useCallback, useEffect, useRef, useState } from "react";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  BookOpen,
  ChartColumn,
  Palette,
  Volume2,
  Volume1,
  VolumeX,
  Sparkles,
  X,
  Check,
  RefreshCw,
  BookHeart,
} from "lucide-react";
import { sound, tune } from "../lib/sound";
import { VERSES } from "../lib/verses";
import { advance, dayIndex, dayNames } from "../lib/catalog";
import { requestJson } from "../lib/planner-store";

export const themes = {
  cozy: "Cozy",
  cutie: "Cutie",
  dark: "Electric Blue",
  koi: "Koi Pond",
  lunar: "Lunar Arcade",
  light: "Sacred",
  nature: "Nature",
};
const volumes = [1, 0.55, 0.25, 0];
export function stored(key, def) {
  try {
    return localStorage.getItem("dat-" + key) ?? def;
  } catch {
    return def;
  }
}
export function store(key, value) {
  try {
    localStorage.setItem("dat-" + key, value);
  } catch {}
}
export function Modal({ title, onClose, children, kind }) {
  const ref = useRef();
  useEffect(() => {
    const el = ref.current;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className={"modal " + kind}
      aria-labelledby="modal-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current && e.clientX >= 0) {
          const r = ref.current.getBoundingClientRect();
          if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
            onClose();
        }
      }}
    >
      <header>
        <h2 id="modal-title">{title}</h2>
        <button className="plain" onClick={onClose} aria-label="Đóng">
          <X size={21} />
        </button>
      </header>
      {children}
    </dialog>
  );
}
export function ThemePicker({ theme, change }) {
  return (
    <div className="theme-list modal-body">
      {Object.entries(themes).map(([key, title]) => (
        <button
          key={key}
          aria-pressed={key === theme}
          onClick={() => change(key)}
          className="theme-sample"
          data-skin={key}
        >
          <img alt="" src={key === "light" ? "/img/jesus-water.jpg" : "/scenes/" + key + ".svg"} />
          <span>
            <img className="swatch-friend" alt="" src={"/buddies/" + key + ".svg"} />
            {title}
            {key === theme && <Check size={16} />}
          </span>
        </button>
      ))}
    </div>
  );
}
export function Header({ tab, selectTab, theme, onTheme, chat, demo }) {
  const [volume, setVolume] = useState(() => Number(stored("volume", 0.55)));
  const Speaker = volume === 0 ? VolumeX : volume <= 0.55 ? Volume1 : Volume2;
  useEffect(() => {
    tune(theme, volume);
  }, [theme, volume]);
  function cycle() {
    const next = volumes[(volumes.indexOf(volume) + 1) % volumes.length];
    setVolume(next);
    store("volume", next);
    tune(theme, next);
    sound("lift");
  }
  return (
    <header className="top">
      <div className="wrap top-inner">
        <button className="brand" onClick={() => selectTab("plan")}>
          <img alt="" src={"/buddies/" + theme + ".svg"} width="44" height="44" />
          Weekly Planner{demo && <small>Demo</small>}
        </button>
        <nav aria-label="Điều hướng">
          {Object.entries({
            plan: ["Kế hoạch", CalendarDays],
            stats: ["Thống kê", ChartColumn],
            word: ["Lời Chúa", BookOpen],
          }).map(([key, [label, Icon]]) => (
            <button key={key} aria-current={key === tab ? "page" : undefined} onClick={() => selectTab(key)}>
              <Icon size={18} />
              {label}
            </button>
          ))}
        </nav>
        <div className="tools">
          <button
            onClick={cycle}
            className="plain"
            aria-label={"Âm lượng " + Math.round(volume * 100) + "%"}
            title={"Âm lượng " + Math.round(volume * 100) + "%"}
          >
            <Speaker size={20} />
          </button>
          <button className="soft-btn palette" onClick={onTheme} aria-label="Đổi giao diện">
            <Palette size={18} />
            <span>{themes[theme]}</span>
          </button>
          <button className="primary ask" onClick={chat} aria-label="Hỏi AI">
            <Sparkles size={17} fill="currentColor" />
            <span>Hỏi AI</span>
          </button>
        </div>
      </div>
    </header>
  );
}
function Progress({ name, items }) {
  const n = items.filter((t) => t.done).length;
  return (
    <div className="progress">
      <span>
        {name}{" "}
        <b>
          {n}/{items.length}
        </b>
      </span>
      <div className="track">
        <i style={{ width: (items.length ? (n / items.length) * 100 : 0) + "%" }} />
      </div>
    </div>
  );
}
export function Banner({ verse, open, dayTasks, weekTasks, theme, selected, today, win, reacting }) {
  return (
    <div className={"banner" + (win ? " win" : reacting ? " reacting" : "")}>
      <div className="scenery" key={theme}>
        <img alt="" src={theme === "light" ? "/img/jesus-water.jpg" : "/scenes/" + theme + ".svg"} />
      </div>
      <div className="banner-inner">
        <h1>
          {dayNames[dayIndex(selected)]}, {Number(selected.slice(8))} tháng {Number(selected.slice(5, 7))}
        </h1>
        <button className="verse-line" onClick={open}>
          <span className="quote">“{verse.vi || verse.en}”</span>
          <cite>
            <BookHeart size={14} />
            {(verse.vi && verse.refVi) || verse.ref || "Lời Chúa"}
            <ChevronRight size={13} />
          </cite>
        </button>
        <div className="progress-set">
          <Progress name={selected === today ? "Hôm nay" : "Trong ngày"} items={dayTasks} />
          <Progress name="Cả tuần" items={weekTasks} />
        </div>
      </div>
      <div className="air" aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
        <i />
      </div>
      <div className="twinkles" aria-hidden="true">
        <i>✦</i>
        <i>✦</i>
        <i>✧</i>
      </div>
    </div>
  );
}
export function Calendar({ date, today, days, weekTasks, onDate }) {
  return (
    <div className="calendar">
      <div className="page-clips" aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
      </div>
      <div className="cal-top">
        <CalendarDays size={19} />
        <h2>
          Tháng {Number(date.slice(5, 7))}, {date.slice(0, 4)}
        </h2>
        <button className="soft-btn" onClick={() => onDate(today)}>
          Hôm nay
        </button>
        <button className="plain" aria-label="Tuần trước" onClick={() => onDate(advance(date, -7))}>
          <ChevronLeft size={20} />
        </button>
        <button className="plain" aria-label="Tuần sau" onClick={() => onDate(advance(date, 7))}>
          <ChevronRight size={20} />
        </button>
      </div>
      <div className="days" key={days[0]}>
        {days.map((key, i) => {
          const list = weekTasks.filter((t) => t.date === key);
          return (
            <button
              key={key}
              onClick={() => onDate(key)}
              aria-label={dayNames[i] + " " + key}
              aria-pressed={key === date}
              aria-current={key === today ? "date" : undefined}
            >
              <span>{i === 6 ? "CN" : "T" + (i + 2)}</span>
              <b>{Number(key.slice(8))}</b>
              {key === date && <i aria-hidden="true" className="selected-flair" />}
              <span className="dots">
                {list.length > 0 &&
                  (list.every((t) => t.done) ? (
                    <Check size={13} strokeWidth={3} />
                  ) : (
                    list
                      .filter((t) => !t.done)
                      .slice(0, 3)
                      .map((t) => <i key={t.id} />)
                  ))}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function useVerse(today) {
  const [verse, setVerse] = useState(VERSES[2]);
  const [loading, setLoading] = useState(false);
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const v = await requestJson("/api/verse");
      if (!v.en) throw Error();
      setVerse(v);
    } catch {
      setVerse(VERSES[Math.floor(Math.random() * VERSES.length)]);
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load, today]);
  return { verse: { ...verse, en: [].concat(verse.en).join(" ") }, load, loading };
}
export function Scripture({ verse, loading, load }) {
  return (
    <article className="card scripture">
      <img alt="" src="/img/jesus-boat.jpg" />
      <div>
        <h2>
          <BookHeart size={22} /> Lời Chúa hôm nay
        </h2>
        <p>{verse.vi}</p>
        <blockquote>{verse.en}</blockquote>
        <cite>{verse.refVi || verse.ref}</cite>
        <button className="soft-btn" onClick={load} disabled={loading}>
          <RefreshCw size={16} />
          Câu khác
        </button>
      </div>
    </article>
  );
}
