import { useCallback, useEffect, useRef, useState } from "react";
import {
  CalendarDays,
  FolderOpen,
  Heart,
  Mail,
  Home,
  CloudSun,
  Headphones,
  Expand,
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
import { themeGroups, themes, scene, isWellbeing, useSkin } from "../lib/skin";
import { sound, tune } from "../lib/sound";
import { useDateMotion } from "../lib/feedback";
import { VERSES } from "../lib/verses";
import { advance, dayIndex, dayNames } from "../lib/catalog";
import { requestJson } from "../lib/planner-store";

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
export function useAmbience() {
  const [enabled, setEnabled] = useState(() => stored("ambient", "on") !== "off");
  const [query] = useState(() => matchMedia("(prefers-reduced-motion: reduce)"));
  const [reduced, setReduced] = useState(query.matches);
  const [visible, setVisible] = useState(!document.hidden);
  useEffect(() => {
    const preference = () => setReduced(query.matches);
    const visibility = () => setVisible(!document.hidden);
    query.addEventListener("change", preference);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      query.removeEventListener("change", preference);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [query]);
  function toggle(value) {
    store("ambient", value ? "on" : "off");
    setEnabled(value);
  }
  return { enabled, reduced, live: enabled && !reduced && visible, toggle };
}

export function ThemePicker({ theme, change, ambience }) {
  const [hover, setHover] = useState(() => stored("hover", "on") !== "off");
  const [cue, setCue] = useState("done");
  const muted = Number(stored("volume", 0.55)) === 0;
  return (
    <div className="modal-body theme-studio">
      <div className="sound-tools">
        <label>
          <input
            type="checkbox"
            checked={hover}
            onChange={(e) => {
              const enabled = e.target.checked;
              setHover(enabled);
              store("hover", enabled ? "on" : "off");
              document.documentElement.dataset.hoverSound = enabled ? "on" : "off";
            }}
          />
          Âm khi rê chuột
        </label>
        <label>
          <input
            type="checkbox"
            checked={ambience.enabled && !ambience.reduced}
            disabled={ambience.reduced}
            onChange={(e) => ambience.toggle(e.target.checked)}
          />
          Chuyển động nền
        </label>
        {ambience.reduced && <small>Máy đang bật Giảm chuyển động.</small>}
        {muted ? (
          <small>Bật loa ở đầu trang để nghe thử</small>
        ) : (
          <label className="preview-sound">
            <Volume2 size={16} aria-hidden="true" />
            Nghe thử
            <select aria-label="Âm nghe thử" value={cue} onChange={(e) => setCue(e.target.value)}>
              <option value="done">Hoàn thành việc</option>
              <option value="select">Chọn ngày</option>
              <option value="save">Lưu thay đổi</option>
            </select>
          </label>
        )}
      </div>
      {themeGroups.map(([heading, group]) => (
        <section className="theme-group" key={heading}>
          <h3>{heading}</h3>
          <div className="theme-list">
            {Object.entries(group).map(([key, title]) => (
              <div key={key} className="theme-option" data-skin={key}>
                <button
                  aria-pressed={key === theme}
                  onClick={() => change(key)}
                  className="theme-sample"
                  data-skin={key}
                  aria-label={title}
                >
                  <img alt="" src={scene(key)} loading="lazy" decoding="async" />
                  <span>
                    {title}
                    {key === theme && <Check size={16} />}
                  </span>
                </button>
                <button
                  type="button"
                  className="listen"
                  aria-label={"Nghe thử " + title}
                  title={"Nghe thử " + title}
                  disabled={muted}
                  onClick={() => sound(cue, key)}
                >
                  {muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
                </button>
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
function PaletteSticker() {
  return (
    <svg className="palette-sticker" viewBox="0 0 40 40" aria-hidden="true" width="32" height="32">
      <path
        d="M22 3C-1 2-4 34 16 37q8 1 6-6c-2-5 3-6 7-5 13 2 11-21-7-23Z"
        fill="#ffdf93"
        stroke="#523047"
        strokeWidth="2.3"
      />
      <circle cx="11" cy="15" r="3.5" fill="#ed6978" />
      <circle cx="19.5" cy="10" r="3.5" fill="#8561ed" />
      <circle cx="29" cy="13" r="3.5" fill="#3485e1" />
      <circle cx="10" cy="25" r="3.5" fill="#37b491" />
      <path d="M22 24Q36 2 38 4T25 27Z" fill="#fe9559" stroke="#482e43" strokeWidth="1.8" />
      <path d="M25 27q1 7-9 5 3-1 2-5t7 0" fill="#bd63db" stroke="#482e43" strokeWidth="1.8" />
    </svg>
  );
}
export function Header({ wide, tab, selectTab, theme, onTheme, chat, demo }) {
  const [volume, setVolume] = useState(() => Number(stored("volume", 0.55)));
  const Speaker = volume === 0 ? VolumeX : volume <= 0.55 ? Volume1 : Volume2;
  useEffect(() => {
    document.documentElement.dataset.hoverSound = stored("hover", "on");
    tune(theme, volume);
  }, [theme, volume]);
  function cycle() {
    const next = volumes[(volumes.indexOf(volume) + 1) % volumes.length];
    setVolume(next);
    store("volume", next);
    tune(theme, next);
    sound("lift");
  }
  const tabIcons = {
    trail: [Home, ChartColumn, BookOpen],
    peach: [Home, ChartColumn, BookOpen],
    aura: [Home, Heart, BookOpen],
    apple: [Heart, FolderOpen, Mail],
    meadow: [Home, FolderOpen, CloudSun],
    radar: [Headphones, ChartColumn, BookOpen],
    flight: [Home, ChartColumn, BookOpen],
  }[theme] || [CalendarDays, ChartColumn, BookOpen];
  const palette = (
    <button
      className={wide ? "soft-btn palette" : "dock-tool palette"}
      onClick={onTheme}
      aria-haspopup="dialog"
      aria-label="Đổi giao diện"
    >
      {wide ? (
        <Palette size={18} />
      ) : isWellbeing(theme) ? (
        <Palette className="palette-sticker" />
      ) : (
        <PaletteSticker />
      )}
      <span>{wide ? themes[theme] : "Giao diện"}</span>
    </button>
  );
  const assistant = (
    <button
      className={wide ? "primary ask" : "dock-tool ask"}
      onClick={chat}
      aria-haspopup="dialog"
      aria-label="Hỏi AI"
    >
      {wide ? (
        <Sparkles size={17} fill="currentColor" />
      ) : (
        <span className="assistant-sticker" aria-hidden="true">
          <img alt="" src={"/buddies/" + theme + ".svg"} />
          <Sparkles size={14} fill="currentColor" />
        </span>
      )}
      <span>Hỏi AI</span>
    </button>
  );
  return (
    <header className="top">
      <div className="wrap top-inner">
        <button className="brand" onClick={() => selectTab("plan")}>
          <img alt="" src={"/buddies/" + theme + ".svg"} width="44" height="44" />
          Weekly Planner{demo && <small>Demo</small>}
        </button>
        <nav aria-label="Điều hướng">
          {Object.entries({
            plan: ["Kế hoạch", tabIcons[0]],
            stats: ["Thống kê", tabIcons[1]],
            word: ["Lời Chúa", tabIcons[2]],
          }).map(([key, [label, Icon]]) => (
            <button key={key} aria-current={key === tab ? "page" : undefined} onClick={() => selectTab(key)}>
              <Icon size={18} />
              {label}
            </button>
          ))}
          {!wide && palette}
          {!wide && assistant}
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
          {wide && palette}
          {wide && assistant}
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
        <i style={{ transform: "scaleX(" + (items.length ? n / items.length : 0) + ")" }} />
      </div>
    </div>
  );
}
function DayProgress({ theme, dayTasks, weekTasks, selected, today }) {
  const dayLabel = selected === today ? "Hôm nay" : "Trong ngày";
  if (theme !== "trail") {
    return (
      <div className="progress-set">
        <Progress name={dayLabel} items={dayTasks} />
        <Progress name="Cả tuần" items={weekTasks} />
      </div>
    );
  }
  const done = dayTasks.filter((t) => t.done).length;
  const ratio = dayTasks.length ? done / dayTasks.length : 0;
  return (
    <div className="walk">
      <div className="walk-count">
        <strong>
          {dayLabel} · {done}/{dayTasks.length}
        </strong>
        <span>
          Cả tuần · {weekTasks.filter((t) => t.done).length}/{weekTasks.length}
        </span>
      </div>
      <div
        className="pathway"
        role="progressbar"
        aria-label="Hành trình trong ngày"
        aria-valuenow={Math.round(100 * ratio)}
        style={{ "--progress": ratio }}
      >
        <i aria-hidden="true">
          <Heart fill="currentColor" size={14} />
        </i>
        <span aria-hidden="true">{ratio === 1 ? <Check strokeWidth={3} size={16} /> : "?"}</span>
        <img src="/buddies/trail.svg" width="28" height="28" alt="" />
      </div>
    </div>
  );
}

export function Banner({ verse, open, openArt, live, dayTasks, weekTasks, theme, selected, today }) {
  return (
    <div className="banner">
      <button
        className="scenery"
        aria-label={"Xem tranh " + themes[theme]}
        aria-haspopup="dialog"
        onClick={openArt}
      >
        <img key={theme} alt="" src={scene(theme, live)} fetchPriority="high" />
        <span data-feedback-face>
          <Expand size={15} />
        </span>
      </button>
      <div className="banner-inner">
        <i className="banner-mark" aria-hidden="true" />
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
        <DayProgress
          theme={theme}
          dayTasks={dayTasks}
          weekTasks={weekTasks}
          selected={selected}
          today={today}
        />
      </div>
    </div>
  );
}
export function Calendar({ date, today, days, weekTasks, onDate }) {
  const tracker = useSkin() === "lime";
  const { strip, select } = useDateMotion(date, days[0], onDate);
  return (
    <div className="calendar">
      <div className="daylight" aria-hidden="true">
        <i />
        <i />
      </div>
      <div className="cal-top">
        <CalendarDays size={19} />
        <h2>
          Tháng {Number(date.slice(5, 7))}, {date.slice(0, 4)}
        </h2>
        <button className="soft-btn" onClick={() => select(today)}>
          Hôm nay
        </button>
        <button className="plain" aria-label="Tuần trước" onClick={() => onDate(advance(date, -7))}>
          <ChevronLeft size={20} />
        </button>
        <button className="plain" aria-label="Tuần sau" onClick={() => onDate(advance(date, 7))}>
          <ChevronRight size={20} />
        </button>
      </div>
      <div className="days" key={days[0]} ref={strip}>
        {days.map((key, i) => {
          const list = weekTasks.filter((t) => t.date === key);
          const finished = list.filter((t) => t.done).length;
          const complete = list.length > 0 && finished === list.length;
          return (
            <button
              key={key}
              onClick={() => select(key)}
              aria-label={dayNames[i] + " " + key}
              aria-pressed={key === date}
              aria-current={key === today ? "date" : undefined}
              aria-description={
                tracker && list.length ? "Đã xong " + finished + "/" + list.length + " việc" : undefined
              }
            >
              {key === date && (
                <span className="day-light" aria-hidden="true">
                  <i />
                </span>
              )}
              {tracker && (
                <span className="habit-dot" data-finished={complete || undefined} aria-hidden="true">
                  {complete ? (
                    <Check size={16} strokeWidth={3} />
                  ) : list.length > 0 ? (
                    finished + "/" + list.length
                  ) : (
                    "–"
                  )}
                </span>
              )}
              <span>{i === 6 ? "CN" : "T" + (i + 2)}</span>
              <b>{Number(key.slice(8))}</b>
              <span className="dots">
                {list.length > 0 &&
                  (complete ? (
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
