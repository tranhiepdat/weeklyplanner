import { createContext, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { createPlannerStore, vietnamDay } from "../lib/planner-store.js";

const PlannerContext = createContext(null);
const CACHE_KEY = "dat-planner-v3";
function readCache(key) {
  try {
    const cached =
      localStorage.getItem(key) ?? (key === CACHE_KEY ? localStorage.getItem("dat-planner-v2") : null);
    return JSON.parse(cached);
  } catch {
    return null;
  }
}

export function PlannerProvider({ children, request, cacheKey = CACHE_KEY }) {
  const [mounted, setMounted] = useState(false);
  const [today, setToday] = useState(() => vietnamDay());
  const [store] = useState(() => createPlannerStore({ request }));
  const state = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  const initialized = useRef(false),
    rolledDay = useRef("");

  useEffect(() => {
    if (!initialized.current) {
      initialized.current = true;
      store.restoreCache(readCache(cacheKey));
      void store.sync({ full: true });
      setMounted(true);
    }
    let midnight, focusTimer;
    const visible = () => document.visibilityState === "visible" && navigator.onLine;
    const checkDay = () => {
      clearTimeout(midnight);
      const day = vietnamDay();
      setToday(day);
      const tomorrow = Date.parse(day + "T00:00:00+07:00") + 86400000;
      midnight = setTimeout(
        () => {
          if (visible()) void store.sync({ full: true });
          checkDay();
        },
        Math.max(1, tomorrow - Date.now()),
      );
    };
    checkDay();
    // Focus, online and visibilitychange often arrive together on mobile.
    const refresh = () => {
      clearTimeout(focusTimer);
      focusTimer = setTimeout(() => {
        if (visible()) void store.sync({ full: true });
        checkDay();
      }, 100);
    };
    const poll = setInterval(() => {
      if (visible()) void store.sync();
    }, 15000);
    window.addEventListener("focus", refresh);
    window.addEventListener("online", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(poll);
      clearTimeout(midnight);
      clearTimeout(focusTimer);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("online", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [store, cacheKey]);

  useEffect(() => {
    if (!state.serverLoaded || state.syncing || state.syncError || rolledDay.current === today) return;
    if (document.visibilityState !== "visible" || !navigator.onLine) return;
    rolledDay.current = today;
    void store.rollover(today);
  }, [store, state.serverLoaded, state.syncing, state.syncError, today]);

  useEffect(() => {
    if (!state.serverLoaded || state.pendingCount || state.isDemo) return;
    // Write only acknowledged changes and let rendering/drag gestures go first.
    const save = () => {
      try {
        localStorage.setItem(cacheKey, JSON.stringify({ tasks: state.tasks }));
      } catch {}
    };
    if (window.requestIdleCallback) {
      const id = window.requestIdleCallback(save, { timeout: 1000 });
      return () => window.cancelIdleCallback(id);
    }
    const timer = setTimeout(save, 100);
    return () => clearTimeout(timer);
  }, [cacheKey, state.tasks, state.pendingCount, state.serverLoaded, state.isDemo]);

  // The optimistic overlay and recoverable drafts only live in this tab.
  const unsaved = state.pendingCount > 0 || state.errors.length > 0;
  useEffect(() => {
    if (!unsaved) return;
    const warn = (event) => {
      event.preventDefault();
      event.returnValue = true;
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsaved]);

  const value = useMemo(() => ({ ...state, ...store, today }), [state, store, today]);
  return (
    <PlannerContext.Provider value={value}>
      {mounted ? (
        children
      ) : (
        <div aria-busy="true" className="opening">
          <div className="top">
            <div className="wrap top-inner">
              <div className="brand">
                <img src="/apple.svg" width="40" height="40" alt="" />
                Weekly Planner
              </div>
            </div>
          </div>
          <main className="wrap">
            <div className="banner">
              <div className="banner-inner">
                <h2 role="status">Đang mở lịch…</h2>
              </div>
            </div>
            <div className="workspace">
              <div className="card" aria-hidden="true">
                <i />
                <i />
                <i />
              </div>
            </div>
          </main>
        </div>
      )}
    </PlannerContext.Provider>
  );
}

export function usePlanner() {
  const planner = useContext(PlannerContext);
  if (!planner) throw new Error("PlannerProvider is missing");
  return planner;
}

export function PlannerSyncNotice({ onEdit }) {
  const p = usePlanner();
  if (!p.syncError && !p.errors.length && !p.pendingCount) return null;
  return (
    <div className="sync-notice" aria-live="polite">
      {p.syncError && (
        <div role="alert">
          {p.syncError} <button onClick={() => p.sync({ full: true })}>Thử đồng bộ lại</button>
        </div>
      )}
      {p.errors.map((e) => {
        const task = e.draft && p.tasks.find((t) => t.id === e.draft.id);
        const name = e.draft?.patch.name || task?.name || e.createName;
        return (
          <div key={e.id} role="alert">
            {name && <>Chưa lưu “{name}”. </>}
            {e.message}{" "}
            {!e.conflict && (!e.draft || task) && (
              <button onClick={() => p.retryError(e.id)}>Thử lưu lại</button>
            )}
            {task && onEdit && <button onClick={() => onEdit(task, true)}>Mở bản nháp</button>}
            {(e.createName || (e.draft && !task)) && (
              <button onClick={() => p.discardError(e.id)}>Bỏ qua</button>
            )}
          </div>
        );
      })}
      {p.pendingCount > 0 && <span>Đang lưu {p.pendingCount} thay đổi…</span>}
    </div>
  );
}
