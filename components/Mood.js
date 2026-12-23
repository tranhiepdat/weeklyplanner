import { useState, useRef, useEffect } from "react";
import { useSkin, illustrated, isWellbeing } from "../lib/skin";
import { Heart, CloudRain, Cloud, CloudSun, Sun, Rainbow } from "lucide-react";
import { requestJson } from "../lib/planner-store";
import { advance } from "../lib/catalog";
import { sound } from "../lib/sound";

export function useMoods(date) {
  const [moods, set] = useState({});
  const [error, fail] = useState(null);
  const queue = useRef(Promise.resolve()),
    updates = useRef({}),
    version = useRef(0);
  useEffect(() => {
    try {
      const value = Number(localStorage.getItem("dat-mood:" + date));
      if (value >= 1 && value <= 5) set((m) => (m[date] ? m : { ...m, [date]: value }));
    } catch {}
  }, [date]);
  useEffect(() => {
    let off = false,
      busy = false;
    async function load() {
      if (document.hidden || busy) return;
      const n = version.current;
      busy = true;
      try {
        const data = await requestJson("/api/mood");
        if (!off && n === version.current) set((m) => ({ ...m, ...data.moods, ...updates.current }));
      } catch {
        /* Keep the locally saved mood when Notion isn't available. */
      } finally {
        busy = false;
      }
    }
    load();
    window.addEventListener("focus", load);
    return () => {
      off = true;
      window.removeEventListener("focus", load);
    };
  }, []);
  function save(score, day = date) {
    sound("select");
    set((m) => ({ ...m, [day]: score }));
    try {
      localStorage.setItem("dat-mood:" + day, score);
    } catch {}
    version.current++;
    updates.current[day] = score;
    queue.current = queue.current.then(async () => {
      try {
        await requestJson("/api/mood", { method: "POST", body: { date: day, score } });
        if (updates.current[day] === score) delete updates.current[day];
        fail((old) => (old?.day === day ? null : old));
      } catch {
        fail({ day, score });
      } finally {
        version.current++;
      }
    });
  }
  return { moods, save, error };
}
const labels = ["Nặng lòng", "Mỏi mệt", "Bình an", "Vui tươi", "Hân hoan"];
const faces = ["😔", "😕", "😌", "😊", "🥰"];
const skies = [CloudRain, Cloud, CloudSun, Sun, Rainbow];
export function Mood({ today, selectedDate, moods, save, error }) {
  const theme = useSkin();
  const weather = !isWellbeing(theme) && illustrated(theme);
  const aura = theme === "aura";
  const week = Array.from({ length: 7 }, (_, i) => advance(selectedDate, i - 6));
  const recorded = week.map((date) => moods[date]).filter(Boolean);
  const counts =
    aura &&
    labels
      .map((label, i) => ({
        label,
        score: i + 1,
        n: recorded.filter((value) => value === i + 1).length,
      }))
      .filter((row) => row.n)
      .sort((a, b) => b.n - a.n);
  return (
    <div className="mood card">
      <h2>
        <Heart size={20} fill="currentColor" />
        {selectedDate === today ? "Hôm nay bạn thế nào?" : "Tâm trạng trong ngày"}
      </h2>
      <div className="mood-pick">
        {aura && (
          <svg viewBox="0 0 300 56" preserveAspectRatio="none" aria-hidden="true" className="mood-wave">
            <path
              fill="#853de6"
              d="M0 7Q15 0 30 11T60 9T90 9T120 8T150 10T180 11T210 10T240 9T270 9T300 9V45Q285 38 270 46T240 47T210 47T180 46T150 46T120 46T90 44T60 44T30 45T0 44Z"
            />
          </svg>
        )}
        {skies.map((Icon, i) => (
          <button
            key={i}
            title={labels[i]}
            aria-label={labels[i]}
            aria-pressed={moods[selectedDate] === i + 1}
            onClick={() => save(i + 1)}
          >
            {weather ? <Icon aria-hidden="true" size={23} strokeWidth={1.65} /> : faces[i]}
          </button>
        ))}
      </div>
      {aura && (
        <p className="mood-chosen" aria-live="polite">
          {labels[moods[selectedDate] - 1] || "Chọn cảm xúc của bạn"}
        </p>
      )}
      {aura && recorded.length > 0 ? (
        <section className="mood-share" aria-label="Tâm trạng 7 ngày">
          <h3>
            7 ngày qua <small>{recorded.length} ngày đã ghi</small>
          </h3>
          {counts.map(({ label, n, score }) => {
            const pct = Math.round((n * 100) / recorded.length);
            return (
              <div key={label} style={{ "--share": pct + "%" }}>
                <span aria-hidden="true">{faces[score - 1]}</span>
                {label}
                <b>{pct}%</b>
              </div>
            );
          })}
        </section>
      ) : (
        <section className="mood-history" aria-label="Tâm trạng 7 ngày">
          <p>
            7 ngày qua <span>{labels[moods[selectedDate] - 1]}</span>
          </p>
          <ol>
            {week.map((date) => (
              <li key={date} title={labels[moods[date] - 1] || "Chưa ghi nhận"}>
                <span>{labels[moods[date] - 1] || "Chưa ghi nhận"}</span>
                <i style={{ transform: "scaleY(" + (moods[date] || 0) / 5 + ")" }} />
                <time dateTime={date}>{date.slice(-2)}</time>
              </li>
            ))}
          </ol>
        </section>
      )}
      {error && (
        <button className="error" onClick={() => save(error.score, error.day)}>
          Chưa lưu được tâm trạng. Thử lại
        </button>
      )}
    </div>
  );
}
