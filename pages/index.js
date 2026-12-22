import dynamic from "next/dynamic";
import { memo, useMemo, useRef, useState, useEffect, useCallback } from "react";
import { ChevronDown, ClipboardList, Plus, RefreshCw, Sparkles, ArrowDownWideNarrow } from "lucide-react";
import { usePlanner, PlannerSyncNotice } from "../components/PlannerProvider";
import { requestJson } from "../lib/planner-store";
import {
  Banner,
  Calendar,
  Header,
  Modal,
  ThemePicker,
  Scripture,
  useVerse,
  stored,
  store,
  themes,
} from "../components/Header";
import { Mood, useMoods } from "../components/Mood";
import { Board } from "../components/Board";
import { weekOf } from "../lib/catalog";
import { taskBaseScore } from "../lib/analytics";
import { sound, tune } from "../lib/sound";

const Stats = memo(dynamic(() => import("../components/Stats")));
const TaskBoard = memo(Board);
const WeekStrip = memo(Calendar);
const Chat = dynamic(() => import("../components/Chat"));
const Editor = dynamic(() => import("../components/Editors").then((m) => m.Editor));
const PlanDay = dynamic(() => import("../components/Editors").then((m) => m.PlanDay));
const modes = { priority: "Ưu tiên", session: "Thủ công", type: "Loại việc" };
const pref = (key, list, def) => (Object.hasOwn(list, stored(key, "")) ? stored(key) : def);

function useWide() {
  const [wide, set] = useState(() => matchMedia("(min-width: 960px)").matches);
  useEffect(() => {
    const media = matchMedia("(min-width: 960px)");
    const change = () => set(media.matches);
    media.addEventListener("change", change);
    return () => media.removeEventListener("change", change);
  }, []);
  return wide;
}

export default function Home() {
  const planner = usePlanner();
  const { today, tasks, planBatch, sync, isDemo, getSnapshot, toggleTask } = planner;
  const [theme, setTheme] = useState(() => pref("theme", themes, "cozy"));
  const [tab, setTab] = useState(() => pref("tab", { plan: 1, stats: 1, word: 1 }, "plan"));
  const [mode, setMode] = useState(() => pref("sortmode", modes, "priority"));
  const [selected, setDate] = useState(today);
  const lastToday = useRef(today);
  const [modal, show] = useState(null);
  const [toast, tell] = useState(null);
  const [pop, burst] = useState(null);
  const [remoteProjects, setProjects] = useState([]);
  const projectRequest = useRef(0);
  const wide = useWide();
  const scripture = useVerse(today);
  const mood = useMoods(selected);
  const days = useMemo(() => weekOf(selected), [selected]);
  const weekTasks = useMemo(() => tasks.filter((t) => days.includes(t.date)), [days, tasks]);
  const dayTasks = useMemo(() => weekTasks.filter((t) => t.date === selected), [selected, weekTasks]);
  const undated = useMemo(
    () => (selected === today ? tasks.filter((t) => !t.date) : []),
    [today, selected, tasks],
  );
  const projects = useMemo(
    () => [...new Set([...remoteProjects, ...tasks.flatMap((t) => t.project || [])])],
    [remoteProjects, tasks],
  );
  const refreshProjects = useCallback(async (options) => {
    const n = ++projectRequest.current;
    if (Array.isArray(options)) return setProjects(options);
    try {
      const data = await requestJson("/api/projects");
      if (n === projectRequest.current) setProjects(data.projects || []);
    } catch {
      /* Existing project tags remain available while offline. */
    }
  }, []);
  const close = () => show((current) => (current === modal ? null : current));
  const notify = useCallback((message, undo) => tell({ message, undo }), []);
  useEffect(() => {
    if (!toast) return;
    const timeout = setTimeout(() => tell(null), toast.undo ? 7000 : 2700);
    return () => clearTimeout(timeout);
  }, [toast]);
  useEffect(() => {
    if (!pop) return;
    const timeout = setTimeout(() => burst(null), 1100);
    return () => clearTimeout(timeout);
  }, [pop]);
  useEffect(() => {
    const previous = lastToday.current;
    setDate((prev) => (prev === previous ? today : prev));
    lastToday.current = today;
  }, [today]);
  useEffect(() => {
    document.documentElement.dataset.skin = theme;
  }, [theme]);
  function selectTab(next) {
    setTab(next);
    store("tab", next);
    window.scrollTo(0, 0);
    sound();
  }
  const pickDate = useCallback((iso) => {
    sound();
    setDate(iso);
  }, []);
  function changeTheme(key) {
    setTheme(key);
    store("theme", key);
    tune(key, Number(stored("volume", 0.55)));
    sound("theme");
    close();
  }
  const editor = useCallback(
    (task, quick = false, session = -1) => {
      void refreshProjects();
      show({ kind: "editor", title: task ? "Sửa công việc" : "Thêm việc", task, session, quick });
    },
    [refreshProjects],
  );
  const add = useCallback((session) => editor(null, false, session), [editor]);
  const pin = useCallback(
    (task) => {
      sound("lift");
      planBatch([{ id: task.id, planTier: task.planTier === "must" ? "optional" : "must" }]);
    },
    [planBatch],
  );
  function chat() {
    void refreshProjects();
    show({ kind: "chat", title: "Trợ lý AI" });
  }
  const move = useCallback(
    (patches) => {
      const reverse = patches.map((patch) => {
        const item = dayTasks.find((t) => t.id === patch.id);
        return Object.fromEntries(Object.keys(patch).map((k) => [k, item[k] ?? null]));
      });
      const result = planBatch(patches);
      notify("Đã đổi vị trí", async () => {
        if (!(await result)) return;
        const current = new Map(getSnapshot().tasks.map((t) => [t.id, t]));
        if (patches.some((p) => Object.keys(p).some((k) => p[k] !== current.get(p.id)?.[k]))) {
          notify("Thứ tự đã thay đổi trên thiết bị khác.");
          return;
        }
        await planBatch(reverse);
      });
    },
    [dayTasks, planBatch, notify, getSnapshot],
  );
  const toggle = useCallback(
    (task) => {
      const value = !task.done;
      const scored = task.date && task.date <= today;
      const win = value && scored && dayTasks.every((t) => t.id === task.id || t.done);
      const node = document.querySelector('[data-row="' + CSS.escape(task.id) + '"] .checkbox');
      const r = node?.getBoundingClientRect();
      if (value && r && scored)
        burst({ x: r.x + 10, y: r.y, points: taskBaseScore(task), win, key: performance.now() });
      sound(win ? "win" : value ? "done" : "undo");
      if (navigator.vibrate && !matchMedia("(prefers-reduced-motion: reduce)").matches) navigator.vibrate(10);
      const saved = toggleTask(task.id, value);
      notify(
        win
          ? "Tuyệt vời! Đã hoàn thành cả ngày."
          : value
            ? scored
              ? "Đã xong · +" + taskBaseScore(task) + " điểm"
              : "Đã xong"
            : "Đã mở lại công việc",
        () => {
          sound("undo");
          return toggleTask(task.id, !value);
        },
      );
      saved.then((ok) => {
        if (!ok) notify("Chưa lưu được thay đổi. Hãy thử lại.");
      });
      if (document.activeElement === node)
        requestAnimationFrame(() =>
          document
            .querySelector('[data-row="' + CSS.escape(task.id) + '"] .checkbox')
            ?.focus({ preventScroll: true }),
        );
    },
    [dayTasks, today, toggleTask, notify],
  );
  const showPlan = tab === "plan";
  const showStats = tab === "stats" || (wide && showPlan);
  const banner = (
    <Banner
      verse={scripture.verse}
      open={() => selectTab("word")}
      dayTasks={dayTasks}
      weekTasks={weekTasks}
      selected={selected}
      today={today}
      theme={theme}
      win={pop?.win}
      reacting={!!pop}
    />
  );
  return (
    <>
      <Header
        demo={isDemo}
        tab={tab}
        selectTab={selectTab}
        theme={theme}
        onTheme={() => show({ kind: "themes", title: "Chọn giao diện" })}
        chat={chat}
      />
      <main className={"wrap view-" + tab}>
        {showPlan && banner}
        <div className="workspace">
          {showPlan && (
            <div className="agenda card">
              <WeekStrip days={days} date={selected} today={today} weekTasks={weekTasks} onDate={pickDate} />
              <div className="actions">
                <h2>{selected === today ? "Việc hôm nay" : "Công việc"}</h2>
                <label className="sort">
                  <ArrowDownWideNarrow size={16} />
                  {modes[mode]}
                  <ChevronDown size={14} />
                  <select
                    aria-label="Sắp xếp"
                    value={mode}
                    onChange={(e) => {
                      setMode(e.target.value);
                      store("sortmode", e.target.value);
                      sound("lift");
                    }}
                  >
                    {Object.entries(modes).map(([key, name]) => (
                      <option value={key} key={key}>
                        {name}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  className="plain"
                  title="Lập kế hoạch ngày"
                  aria-label="Lập kế hoạch ngày"
                  disabled={!dayTasks.some((t) => !t.done && !t.id.startsWith("temp-"))}
                  onClick={() => show({ kind: "planning", title: "Lập kế hoạch ngày" })}
                >
                  <ClipboardList size={19} />
                </button>
                <button className="primary add" aria-label="Thêm việc" onClick={() => add(-1)}>
                  <Plus size={18} strokeWidth={3} /> <span>Thêm việc</span>
                </button>
              </div>
              <PlannerSyncNotice />
              {planner.status === "loading" && (
                <div className="loading" role="status">
                  Đang tải công việc…
                </div>
              )}
              {planner.status === "ok" && (
                <TaskBoard
                  key={selected}
                  items={dayTasks}
                  undated={undated}
                  mode={mode}
                  onMove={move}
                  onToggle={toggle}
                  today={today}
                  onEdit={editor}
                  onAdd={add}
                  onPin={pin}
                />
              )}
              <button className="refresh" onClick={() => sync({ full: true })} disabled={planner.syncing}>
                <RefreshCw size={14} />
                Làm mới
              </button>
            </div>
          )}
          {(showPlan || showStats) && (
            <aside>
              {showStats && (
                <Stats
                  tasks={tasks}
                  moods={mood.moods}
                  today={today}
                  selectedDate={selected}
                  onDate={pickDate}
                />
              )}
              <Mood {...mood} selectedDate={selected} today={today} />
            </aside>
          )}
          {tab === "word" && <Scripture {...scripture} />}
        </div>
      </main>
      {modal && (
        <Modal title={modal.title} kind={modal.kind} onClose={close}>
          {modal.kind === "themes" && <ThemePicker theme={theme} change={changeTheme} />}
          {modal.kind === "chat" && (
            <Chat
              onOpenTask={editor}
              tasks={tasks}
              projects={projects}
              today={today}
              selectedDate={selected}
              refreshProjects={refreshProjects}
              notify={notify}
            />
          )}
          {modal.kind === "editor" && (
            <Editor
              {...modal}
              date={selected}
              close={close}
              projects={projects}
              refreshProjects={refreshProjects}
              notify={notify}
            />
          )}
          {modal.kind === "planning" && <PlanDay items={dayTasks} close={close} notify={notify} />}
        </Modal>
      )}
      {pop && (
        <div key={pop.key} className="score-pop" style={{ left: pop.x, top: pop.y }} aria-hidden="true">
          +{pop.points}
          {Array.from({ length: pop.win ? 28 : 10 }, (_, i) => (
            <i
              key={i}
              style={{ "--angle": i * 137 + "deg", "--jump": (pop.win ? 120 + i * 7 : 30 + i * 4) + "px" }}
            />
          ))}
        </div>
      )}
      {toast && !modal && (
        <div className="toast" role="status">
          <Sparkles size={17} />
          {toast.message}
          {toast.undo && (
            <button
              onClick={() => {
                tell(null);
                toast.undo();
              }}
            >
              Hoàn tác
            </button>
          )}
        </div>
      )}
    </>
  );
}
