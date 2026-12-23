import dynamic from "next/dynamic";
import { memo, useMemo, useRef, useState, useEffect, useCallback } from "react";
import {
  ChevronDown,
  ClipboardList,
  Plus,
  RefreshCw,
  Undo2,
  Check,
  ArrowDownWideNarrow,
  ArrowLeft,
  ArrowRight,
} from "lucide-react";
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
  useAmbience,
  stored,
  store,
  themes,
} from "../components/Header";
import { Mood, useMoods } from "../components/Mood";
import { Board } from "../components/Board";
import { advance, dayIndex, dayNames, shortDate, weekOf } from "../lib/catalog";
import { taskBaseScore } from "../lib/analytics";
import { defaultSkin, inCollection, isWellbeing, SkinContext } from "../lib/skin";
import { useFeedback } from "../lib/feedback";
import { sound, tune } from "../lib/sound";

const Postcards = dynamic(() => import("../components/Postcards"));
const Stats = memo(dynamic(() => import("../components/Stats")));
const TaskBoard = memo(Board);
const WeekStrip = memo(Calendar);
const Chat = dynamic(() => import("../components/Chat"));
const Editor = dynamic(() => import("../components/Editors").then((m) => m.Editor));
const PlanDay = dynamic(() => import("../components/Editors").then((m) => m.PlanDay));
const actionNames = { toggle: "trạng thái", pin: "ghim", move: "vị trí", reschedule: "ngày" };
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

function ShiftDay({ task, today, onShift }) {
  if (!task)
    return (
      <p className="modal-body" role="alert">
        Việc này không còn ở ngày đang xem.
      </p>
    );
  const base = task.date || today;
  return (
    <div className="modal-body">
      <strong>{task.name}</strong>
      <div className="day-options">
        {[-1, 1].map((offset) => {
          const date = advance(base, offset);
          return (
            <button type="button" key={offset} onClick={() => onShift(task, offset)}>
              <span>
                {offset < 0 ? (
                  <>
                    <ArrowLeft size={16} /> Hôm trước
                  </>
                ) : (
                  <>
                    Hôm sau <ArrowRight size={16} />
                  </>
                )}
              </span>
              <small>
                {dayNames[dayIndex(date)]} · {shortDate(date)}
              </small>
            </button>
          );
        })}
      </div>
      <small>Vuốt thẻ sang trái hoặc phải để dời nhanh.</small>
    </div>
  );
}

export default function Home() {
  const planner = usePlanner();
  useFeedback();
  const { today, tasks, sync, isDemo, getSnapshot, changeBoard, undoBoard } = planner;
  const [theme, setTheme] = useState(() => pref("theme", themes, defaultSkin));
  const [tab, setTab] = useState(() => pref("tab", { plan: 1, stats: 1, word: 1 }, "plan"));
  const [mode, setMode] = useState(() => pref("sortmode", modes, "priority"));
  const [selected, setDate] = useState(today);
  const lastToday = useRef(today);
  const [modal, show] = useState(null);
  const ambience = useAmbience();
  const animatePage = ambience.live && !modal;
  const [toast, tell] = useState(null);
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
    if (!toast || modal) return;
    const timeout = setTimeout(() => tell(null), toast.undo ? 10000 : 2700);
    return () => clearTimeout(timeout);
  }, [toast, modal]);
  useEffect(() => {
    const previous = lastToday.current;
    setDate((prev) => (prev === previous ? today : prev));
    lastToday.current = today;
  }, [today]);
  useEffect(() => {
    document.documentElement.dataset.skin = theme;
    document.documentElement.toggleAttribute("data-collection", inCollection(theme));
    document.documentElement.toggleAttribute("data-wellbeing", isWellbeing(theme));
  }, [theme]);
  function selectTab(next) {
    setTab(next);
    store("tab", next);
    window.scrollTo(0, 0);
    sound("tab");
  }
  const pickDate = useCallback((iso) => {
    sound("select");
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
  function chat() {
    void refreshProjects();
    show({ kind: "chat", title: "Trợ lý AI" });
  }

  const inView = useCallback(
    (entry) =>
      !entry.blocked &&
      ((entry.date || today) === selected ||
        (entry.kind === "reschedule" && entry.changes[0].after.date === selected)),
    [selected, today],
  );
  const available = planner.history.filter(inView);
  const recent = available[0];
  const describe = (entry) => actionNames[entry.kind] + " của " + entry.name;

  const report = useCallback(
    (action, message, reversing = false) => {
      if (!action) return;
      const next = getSnapshot().history.find(inView);
      const destination =
        !reversing && action.entry.kind === "reschedule" ? action.entry.changes[0].after.date : null;
      const notice = { message, undo: next?.key, day: selected, destination };
      tell(notice);
      action.saved.then((ok) => {
        if (ok) return;
        // A slow failure must not replace a newer toast or its undo target.
        const retry = getSnapshot().history.find(inView);
        tell((current) =>
          current !== notice
            ? current
            : {
                message: reversing
                  ? "Chưa hoàn tác được. Thử lại nhé."
                  : "Chưa lưu được thay đổi. Hãy thử lại.",
                undo: retry?.key === action.entry.key ? retry.key : undefined,
                day: selected,
              },
        );
      });
    },
    [getSnapshot, inView, selected],
  );
  const undoRecent = useCallback(
    (key) => {
      const latest = getSnapshot().history.find(inView);
      if (!latest || (key != null && latest.key !== key)) return;
      const action = undoBoard(latest.key);
      if (!action) return;
      sound("undo");
      const next = getSnapshot().history.find(inView);
      report(action, next ? "Tiếp theo · " + next.name : "Đã hoàn tác · " + latest.name, true);
    },
    [getSnapshot, inView, report, undoBoard],
  );
  useEffect(() => {
    if (modal || tab !== "plan" || !recent) return;
    const keydown = (e) => {
      if (
        e.defaultPrevented ||
        e.isComposing ||
        e.altKey ||
        e.shiftKey ||
        !(e.metaKey || e.ctrlKey) ||
        e.key.toLowerCase() !== "z"
      )
        return;
      if (
        e.target.isContentEditable ||
        e.target.closest?.('input,textarea,select,[role="textbox"],dialog') ||
        document.querySelector(".board.dragging")
      )
        return;
      e.preventDefault();
      if (!e.repeat) undoRecent();
    };
    document.addEventListener("keydown", keydown);
    return () => document.removeEventListener("keydown", keydown);
  }, [modal, tab, recent, undoRecent]);

  const pin = useCallback(
    (task) => {
      const pinned = task.planTier === "must";
      sound(pinned ? "undo" : "pin");
      report(
        changeBoard("pin", [{ id: task.id, planTier: pinned ? "optional" : "must" }]),
        (pinned ? "Đã bỏ ghim · " : "Đã ghim · ") + task.name,
      );
    },
    [changeBoard, report],
  );
  const move = useCallback(
    (patches) => report(changeBoard("move", patches), "Đã đổi vị trí"),
    [changeBoard, report],
  );
  const shift = useCallback(
    (task, offset) => {
      if (offset == null) {
        show({ kind: "shift", title: "Dời ngày", id: task.id });
        return;
      }
      const current = getSnapshot().tasks.find((t) => t.id === task.id);
      if (!current || (current.date || today) !== selected) return;
      const date = advance(current.date || today, offset);
      const action = changeBoard("reschedule", [{ id: current.id, date }]);
      if (!action) return;
      show(null);
      sound("drop");
      report(action, "Đã dời sang " + shortDate(date));
    },
    [changeBoard, getSnapshot, report, selected, today],
  );
  const toggle = useCallback(
    (task) => {
      const value = !task.done;
      const scored = task.date && task.date <= today;
      const win = value && scored && dayTasks.every((t) => t.id === task.id || t.done);
      const focused =
        document.activeElement?.closest(".checkbox")?.closest("[data-row]")?.dataset.row === task.id;
      sound(win ? "win" : value ? "done" : "undo");
      report(
        changeBoard("toggle", [{ id: task.id, done: value }]),
        win
          ? "Tuyệt vời! Đã hoàn thành cả ngày."
          : value
            ? scored
              ? "Đã xong · +" + taskBaseScore(task) + " điểm"
              : "Đã xong"
            : "Đã mở lại công việc",
      );
      if (focused)
        requestAnimationFrame(() =>
          document
            .querySelector('[data-row="' + CSS.escape(task.id) + '"] .checkbox')
            ?.focus({ preventScroll: true }),
        );
    },
    [dayTasks, today, changeBoard, report],
  );
  const showToast = toast && !modal && (!toast.day || (tab === "plan" && selected === toast.day));
  const undoToast =
    typeof toast?.undo === "function"
      ? toast.undo
      : recent && toast?.undo === recent.key
        ? () => undoRecent(recent.key)
        : null;
  const refresh = (
    <button className="refresh" onClick={() => sync({ full: true })} disabled={planner.syncing}>
      <RefreshCw size={15} />
      Làm mới
    </button>
  );
  const showPlan = tab === "plan";
  const remaining = dayTasks.filter((t) => !t.done).length;
  const moodCard = <Mood {...mood} selectedDate={selected} today={today} />;
  const moodFirst = theme === "aura" && showPlan;
  const showStats = tab === "stats" || (wide && showPlan);
  const banner = (
    <Banner
      verse={scripture.verse}
      live={animatePage}
      open={() => selectTab("word")}
      openArt={() => show({ kind: "postcards", title: "Thư gửi ngày mai" })}
      dayTasks={dayTasks}
      weekTasks={weekTasks}
      selected={selected}
      today={today}
      theme={theme}
    />
  );
  return (
    <SkinContext.Provider value={theme}>
      <Header
        wide={wide}
        demo={isDemo}
        tab={tab}
        selectTab={selectTab}
        theme={theme}
        onTheme={() => show({ kind: "themes", title: "Chọn giao diện" })}
        chat={chat}
      />
      <PlannerSyncNotice onEdit={editor} />
      <main className={"wrap view-" + tab} key={tab} data-live={animatePage || undefined}>
        <div className="atmosphere" aria-hidden="true">
          <div className="horizon" />
          <div className="sky-detail" />
          <div className="passing" />
          {theme === "cosmic" && (
            <>
              <div className="constellation" />
              <div className="orrery">
                <i />
                <i />
              </div>
            </>
          )}
        </div>
        {showPlan && banner}
        {moodFirst && moodCard}
        <div className="workspace">
          {showPlan && (
            <div className="agenda card">
              <WeekStrip days={days} date={selected} today={today} weekTasks={weekTasks} onDate={pickDate} />
              <div className="actions">
                <h2>
                  {isWellbeing(theme) && dayTasks.length
                    ? remaining
                      ? "Còn " + remaining + " việc"
                      : "Đã xong cả ngày"
                    : selected === today
                      ? "Việc hôm nay"
                      : "Công việc"}
                </h2>
                {recent && (
                  <button
                    className="plain recent-undo"
                    title={"Hoàn tác " + describe(recent) + " (Ctrl/⌘ + Z)"}
                    aria-label={"Hoàn tác " + describe(recent)}
                    aria-keyshortcuts="Control+Z Meta+Z"
                    onClick={() => undoRecent(recent.key)}
                  >
                    <Undo2 size={17} />
                    <span>Hoàn tác · {available.length}</span>
                  </button>
                )}
                {refresh}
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
                      sound("select");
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
                  className="plain plan-day"
                  title="Lập kế hoạch ngày"
                  aria-label="Lập kế hoạch ngày"
                  disabled={!dayTasks.some((t) => !t.done && !t.id.startsWith("temp-"))}
                  onClick={() => show({ kind: "planning", title: "Lập kế hoạch ngày" })}
                >
                  <ClipboardList size={19} />
                  <span>Lập kế hoạch</span>
                </button>
                <button className="primary add" aria-label="Thêm việc" onClick={() => add(-1)}>
                  <Plus size={18} strokeWidth={3} /> <span>Thêm việc</span>
                </button>
              </div>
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
                  onShift={shift}
                  onToggle={toggle}
                  today={today}
                  onEdit={editor}
                  onAdd={add}
                  onPin={pin}
                />
              )}
              {refresh}
            </div>
          )}
          {((showPlan && !moodFirst) || showStats) && (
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
              {!moodFirst && moodCard}
            </aside>
          )}
          {tab === "word" && <Scripture {...scripture} />}
        </div>
      </main>
      {modal && (
        <Modal title={modal.title} kind={modal.kind} onClose={close}>
          {modal.kind === "shift" && (
            <ShiftDay
              task={dayTasks.find((t) => t.id === modal.id) || undated.find((t) => t.id === modal.id)}
              today={today}
              onShift={shift}
            />
          )}
          {modal.kind === "postcards" && (
            <Postcards theme={theme} change={changeTheme} live={ambience.live} />
          )}
          {modal.kind === "themes" && <ThemePicker theme={theme} change={changeTheme} ambience={ambience} />}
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
            />
          )}
          {modal.kind === "planning" && <PlanDay items={dayTasks} close={close} notify={notify} />}
        </Modal>
      )}
      {showToast && (
        <div className="toast" role="status">
          <Check size={17} />
          <span>{toast.message}</span>
          {toast.destination && undoToast && (
            <button
              title={"Xem ngày " + shortDate(toast.destination)}
              onClick={() => {
                pickDate(toast.destination);
                window.scrollTo(0, 0);
                tell(null);
              }}
            >
              Xem
            </button>
          )}
          {undoToast && (
            <button
              title={toast.day && recent ? "Hoàn tác " + describe(recent) : undefined}
              onClick={() => {
                tell(null);
                undoToast();
              }}
            >
              <Undo2 size={16} />
              Hoàn tác
            </button>
          )}
        </div>
      )}
    </SkinContext.Provider>
  );
}
