import { useState, useRef, useEffect } from "react";
import { useSkin, illustrated } from "../lib/skin";
import { Heart, CloudRain, Cloud, CloudSun, Sun, Rainbow } from "lucide-react";
import { requestJson } from "../lib/planner-store";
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
const skies = [CloudRain, Cloud, CloudSun, Sun, Rainbow];
export function Mood({ today, selectedDate, moods, save, error }) {
  const weather = illustrated(useSkin());
  return (
    <div className="mood card">
      <h2>
        <Heart size={20} fill="currentColor" />
        {selectedDate === today ? "Hôm nay bạn thế nào?" : "Tâm trạng trong ngày"}
      </h2>
      <div>
        {skies.map((Icon, i) => (
          <button
            key={i}
            title={labels[i]}
            aria-label={labels[i]}
            aria-pressed={moods[selectedDate] === i + 1}
            onClick={() => save(i + 1)}
          >
            {weather ? (
              <Icon aria-hidden="true" size={23} strokeWidth={1.65} />
            ) : (
              ["😔", "😕", "😌", "😊", "🥰"][i]
            )}
          </button>
        ))}
      </div>
      <span className="mood-garden" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      {error && (
        <button className="error" onClick={() => save(error.score, error.day)}>
          Chưa lưu được tâm trạng. Thử lại
        </button>
      )}
    </div>
  );
}
