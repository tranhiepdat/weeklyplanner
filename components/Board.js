import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  ChevronDown,
  CircleCheck,
  Coffee,
  Ellipsis,
  Flame,
  GripVertical,
  MoonStar,
  Pin,
  Plus,
  Sun,
  Clock3,
  Flag,
  CalendarX2,
} from "lucide-react";
import {
  flags,
  group,
  movePatches,
  sessionIndex,
  sortTasks,
  targetAt,
  typeIndex,
  TYPES,
  LABELS,
} from "../lib/catalog";
import { taskBaseScore } from "../lib/analytics";
import { useFinishing } from "../lib/useFinishing";
import { sound } from "../lib/sound";
import { PinSticker } from "./PinSticker";
import { SessionBadge } from "./SessionBadge";
import { TaskCheck } from "./TaskCheck";

const desktopQuery = "(min-width: 1100px)";
function position(el) {
  // Layout offsets ignore animations on the card and its parent column.
  let x = 0,
    y = 0;
  for (let node = el; node; node = node.offsetParent) {
    x += node.offsetLeft;
    y += node.offsetTop;
  }
  return { x, y };
}

const sections = [
  [0, "Buổi sáng", Sun, "Sáng"],
  [1, "Office", Coffee, "Chiều"],
  [2, "Buổi tối", MoonStar, "Tối"],
  [-1, "Chưa xếp buổi", Clock3, "Chưa xếp buổi"],
];
export function Board({
  items,
  mode,
  onMove,
  onEdit,
  onToggle,
  onPin,
  onAdd,
  today,
  planning = false,
  undated = [],
}) {
  const root = useRef(null);
  const [wide, setWide] = useState(
    () => !planning && typeof window !== "undefined" && matchMedia(desktopQuery).matches,
  );
  useEffect(() => {
    if (planning) return;
    const query = matchMedia(desktopQuery);
    const resize = () => setWide(query.matches);
    resize();
    query.addEventListener("change", resize);
    return () => query.removeEventListener("change", resize);
  }, [planning]);
  const helpId = planning ? "plan-drag-help" : "drag-help";
  const drag = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [marker, setMarker] = useState(null);
  const [collapsed, setCollapsed] = useState(false);
  const lastPositions = useRef(new Map());
  const { check, finishing } = useFinishing(root, onToggle);
  const active = items.filter((t) => !t.done || finishing(t));
  const done = items.filter((t) => t.done && !finishing(t));
  const groups = sections.map(([key, name, Icon, label]) => ({
    key,
    name,
    Icon,
    label,
    finished: done.filter((t) => sessionIndex(t) === key),
    rows: sortTasks(
      active.filter((t) => sessionIndex(t) === key),
      mode,
    ),
  }));
  const pending = active.some((t) => t.id.startsWith("temp-"));
  const layout = JSON.stringify([
    ...groups.map((g) => g.rows.map((t) => [t.id, group(t, mode), t.planOrder, t.done])),
    ...groups.map((g) => g.finished.map((t) => t.id)),
    undated.map((t) => t.id),
  ]);
  const latest = useRef();
  latest.current = { groups, items, mode, onMove, onToggle, pending };

  useLayoutEffect(() => {
    const positions = new Map();
    const moves = [];
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    root.current.querySelectorAll("[data-row]").forEach((el) => {
      const now = { ...position(el), leaving: el.classList.contains("finishing") };
      const previous = lastPositions.current.get(el.dataset.row);
      positions.set(el.dataset.row, now);
      if (reduce || drag.current || !previous || previous.leaving) return;
      const dx = previous.x - now.x,
        dy = previous.y - now.y;
      if (Math.abs(dx) > 1 || Math.abs(dy) > 1) moves.push({ el, dx, dy });
    });
    // Read all positions before starting animations, including cards that
    // React has remounted in a different column after a move or completion.
    const easing = moves.length ? getComputedStyle(root.current).getPropertyValue("--spring").trim() : "";
    for (const { el, dx, dy } of moves) {
      el.animate(
        [
          { transform: `translate3d(${dx}px,${dy}px,0)`, zIndex: 3 },
          { transform: "translate3d(0,0,0)", zIndex: 3 },
        ],
        { duration: Math.abs(dx) > 120 ? 390 : 290, easing: easing || "ease-out" },
      );
    }
    lastPositions.current = positions;
  }, [layout, mode, collapsed, wide]);

  function drop(task, key, index, pointer) {
    const state = latest.current;
    const current = state.items.find((t) => t.id === task.id);
    if (state.pending || !current || current.done) return;
    const complete = key === "done" && wide;
    const patches = complete ? [] : movePatches(state.items, task.id, key, index, state.mode);
    if (!complete && !patches.length) return;
    if (pointer) {
      // Settle the lifted card from the cursor instead of snapping it back
      // to its old column before the animation starts.
      lastPositions.current.set(task.id, {
        x: pointer.box.left + pointer.x - pointer.originX + window.scrollX,
        y: pointer.box.top + pointer.y - pointer.originY + window.scrollY,
      });
    }
    if (complete) {
      setCollapsed(false);
      state.onToggle(current);
    } else {
      state.onMove(patches);
      sound("drop");
    }
  }

  function keyMove(e, task, section) {
    if (!e.key.startsWith("Arrow")) return;
    e.preventDefault();
    const direction = ["ArrowUp", "ArrowLeft"].includes(e.key) ? -1 : 1;
    const other = e.shiftKey || ["ArrowLeft", "ArrowRight"].includes(e.key);
    const dest = other ? groups[groups.indexOf(section) + direction] : section;
    if (!dest) return;
    const index = other ? dest.rows.length : dest.rows.indexOf(task) + direction;
    drop(task, dest.key, index);
    requestAnimationFrame(() =>
      root.current?.querySelector('[data-row="' + CSS.escape(task.id) + '"] .grip')?.focus(),
    );
  }

  function lift(e, task) {
    if (e.button !== 0 || drag.current || pending) return;
    const button = e.currentTarget;
    const row = button.closest("[data-row]");
    const box = row.getBoundingClientRect();
    const scrollParent = button.closest(".modal-body");
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const d = {
      x: e.clientX,
      y: e.clientY,
      originX: e.clientX,
      originY: e.clientY,
      task,
      button,
      row,
      box,
      pid: e.pointerId,
    };
    drag.current = d;
    button.setPointerCapture(d.pid);
    function frame() {
      if (d !== drag.current) return;
      const limit = scrollParent?.getBoundingClientRect() || { top: 0, bottom: innerHeight - 48 };
      const edge = 60;
      const speed = d.y < limit.top + edge ? -12 : d.y > limit.bottom - edge ? 12 : 0;
      if (speed) (scrollParent || window).scrollBy(0, speed);
      d.ghost.style.transform =
        "translate3d(" +
        (d.box.left + d.x - d.originX) +
        "px," +
        (d.box.top + d.y - d.originY) +
        "px,0)" +
        (reduce ? "" : " rotate(-1.5deg)");
      d.hitTest();
      d.frame = requestAnimationFrame(frame);
    }
    d.hitTest = () => {
      const { groups, mode } = latest.current;
      let nearest = null,
        best = Infinity;
      for (const el of root.current.querySelectorAll("[data-group], [data-completed]")) {
        const r = el.getBoundingClientRect();
        const dx = Math.max(0, r.left - d.x, d.x - r.right);
        const dy = Math.max(0, r.top - d.y, d.y - r.bottom);
        // Desktop gaps and the outside edge are cancellation areas. Avoid
        // committing a completion when aiming for the evening column.
        if (wide && (dx || dy)) continue;
        if (el.hasAttribute("data-completed")) {
          const header = el.querySelector(".session-title").getBoundingClientRect();
          if (d.x < r.left + 10 || d.x > r.right - 10 || d.y < header.bottom || d.y > r.bottom - 10) continue;
        }
        const distance = Math.hypot(dx, dy);
        if (dx <= 24 && distance <= 46 && distance < best) {
          best = distance;
          nearest = el;
        }
      }
      let target = null,
        hint = "";
      if (nearest?.hasAttribute("data-completed")) {
        target = { key: "done" };
        hint = "Thả để hoàn thành";
      } else if (nearest) {
        const key = Number(nearest.dataset.group);
        const rows = groups.find((g) => g.key === key).rows.filter((t) => t.id !== task.id);
        let raw = 0;
        if (wide && key === -1) {
          // A strip flows across several rows. First pick the row under the
          // pointer, then the closest cell on that line, including the lifted
          // placeholder so small movements do not change its current slot.
          let bestY = Infinity,
            bestX = Infinity,
            slot = 0;
          for (const el of nearest.querySelectorAll("[data-row]")) {
            const r = el.getBoundingClientRect();
            const dy = Math.max(0, r.top - d.y, d.y - r.bottom);
            const dx = Math.max(0, r.left - d.x, d.x - r.right);
            if (dy < bestY || (dy === bestY && dx < bestX)) {
              bestY = dy;
              bestX = dx;
              raw = slot + Number(el !== row && d.x > r.left + r.width / 2);
            }
            if (el !== row) slot++;
          }
        } else {
          for (const el of nearest.querySelectorAll("[data-row]")) {
            if (el === row) continue;
            const r = el.getBoundingClientRect();
            if (d.y > r.top + r.height / 2) raw++;
          }
        }
        const index = targetAt(rows, task, mode, raw);
        if (index !== raw) hint = "Chọn “Thủ công” để xếp tự do";
        target = {
          key,
          index,
          before: rows[index]?.id,
          after: wide && key === -1 && index === rows.length ? rows.at(-1)?.id : undefined,
        };
      }
      if (hint && d.ghost.dataset.hint !== hint) d.ghost.dataset.hint = hint;
      else if (!hint && d.ghost.dataset.hint) delete d.ghost.dataset.hint;
      if (d.target?.key !== target?.key || d.target?.index !== target?.index) {
        d.target = target;
        setMarker(target);
      }
    };
    d.start = () => {
      setDragging(true);
      d.ghost = row.cloneNode(true);
      d.ghost.className = "task flying";
      d.ghost.inert = true;
      d.ghost.removeAttribute("data-row");
      d.ghost.querySelector(".checkbox")?.removeAttribute("id");
      d.ghost.querySelector("label")?.removeAttribute("for");
      d.ghost.style.width = d.box.width + "px";
      (row.closest("dialog") || document.body).appendChild(d.ghost);
      row.classList.add("lifted");
      sound("lift");
      frame();
    };
  }

  function move(e) {
    const d = drag.current;
    if (!d || e.pointerId !== d.pid) return;
    d.x = e.clientX;
    d.y = e.clientY;
    if (!d.ghost && Math.hypot(d.x - d.originX, d.y - d.originY) > 6) d.start();
  }
  function finish(e, commit = false) {
    const d = drag.current;
    if (!d || (e?.pointerId != null && e.pointerId !== d.pid)) return;
    if (commit && d.ghost && e) {
      d.x = e.clientX;
      d.y = e.clientY;
      d.hitTest();
    }
    setDragging(false);
    drag.current = null;
    cancelAnimationFrame(d.frame);
    d.ghost?.remove();
    d.row.classList.remove("lifted");
    if (d.button.hasPointerCapture(d.pid)) d.button.releasePointerCapture(d.pid);
    setMarker(null);
    if (commit && d.target) drop(d.task, d.target.key, d.target.index, planning ? null : d);
  }
  useEffect(() => {
    const cancel = (e) => {
      if (e.key === "Escape" && drag.current) {
        e.preventDefault();
        finish();
      }
    };
    const blur = () => finish();
    document.addEventListener("keydown", cancel, true);
    window.addEventListener("blur", blur);
    return () => {
      finish();
      document.removeEventListener("keydown", cancel, true);
      window.removeEventListener("blur", blur);
    };
  }, []);
  useLayoutEffect(() => {
    if (drag.current) finish();
  }, [mode, layout, wide]);

  function taskRow(task, section) {
    const kind = typeIndex(task.taskType);
    const { pinned, urgent, important } = flags(task);
    const temp = task.id.startsWith("temp-");
    const marked = marker?.before === task.id;
    const after = marker?.after === task.id;
    const title = task.name;
    const leaving = finishing(task);
    const handle = section && (!task.done || leaving);
    const content = (
      <>
        <span className="task-title">
          {task.icon && <span>{task.icon} </span>}
          {task.name}
        </span>
        <span className="tags">
          <span className="type-tag">{LABELS[kind] || task.taskType || "Khác"}</span>
          {urgent && (
            <span className="urgent">
              <Flame size={12} fill="currentColor" />
              Khẩn
            </span>
          )}
          {important && (
            <span className="important">
              <Flag size={11} fill="currentColor" />
              Quan trọng
            </span>
          )}
          {task.project?.map((p) => (
            <span className="project-tag" key={p}>
              {p}
            </span>
          ))}
          {task.done && !task.date && task.session && <span>{task.session}</span>}
        </span>
      </>
    );
    return (
      <div
        data-row={task.id}
        data-urgent={urgent || undefined}
        data-important={important || undefined}
        key={task.id}
        className={
          "task" +
          (leaving ? " finishing" : task.done ? " completed" : "") +
          (marked ? " insert" : after ? " insert-after" : "") +
          (pinned ? " pinned" : "")
        }
        style={{ "--type": "var(--" + (TYPES[kind] || "neutral") + ")" }}
      >
        {(urgent || important) && <span className="priority-stripes" aria-hidden="true" />}
        {!planning && (!task.done || leaving) && (urgent || important) && (
          <span className="priority-sticker" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
        )}
        {handle && (
          <button
            className="grip plain"
            aria-label={"Di chuyển " + title}
            aria-describedby={helpId}
            disabled={pending || leaving}
            onPointerDown={(e) => lift(e, task)}
            onPointerMove={move}
            onPointerUp={(e) => finish(e, true)}
            onPointerCancel={(e) => finish(e)}
            onLostPointerCapture={(e) => finish(e)}
            onKeyDown={(e) => keyMove(e, task, section)}
          >
            <GripVertical size={17} />
          </button>
        )}
        {planning ? (
          <button
            type="button"
            className="task-content"
            aria-label={(pinned ? "Bỏ ghim " : "Ghim ") + title}
            aria-pressed={pinned}
            disabled={temp}
            onClick={() => onPin(task)}
          >
            {content}
          </button>
        ) : (
          <TaskCheck
            checked={task.done}
            disabled={temp}
            label={(task.done ? "Bỏ hoàn thành " : "Hoàn thành ") + title}
            onChange={() => {
              if (task.date && !task.done) setCollapsed(false);
              check(task);
            }}
          >
            {content}
          </TaskCheck>
        )}
        {task.done && !leaving ? (
          task.date && task.date <= today && <span className="points">+{taskBaseScore(task)}</span>
        ) : (
          <button
            className={"plain pin" + (pinned ? " hot" : "")}
            disabled={temp}
            aria-pressed={pinned}
            aria-label={(pinned ? "Bỏ ghim " : "Ghim ") + title}
            title={pinned ? "Bỏ ghim" : "Ghim ưu tiên"}
            onClick={() => onPin(task)}
          >
            {pinned ? <PinSticker type={TYPES[kind] || "neutral"} /> : <Pin size={17} />}
          </button>
        )}
        {!planning && (
          <button
            className="plain more"
            disabled={temp}
            aria-label={"Sửa " + title}
            aria-haspopup="dialog"
            title="Sửa công việc"
            onClick={() => onEdit(task, true)}
          >
            <Ellipsis size={19} />
          </button>
        )}
      </div>
    );
  }

  function session(section) {
    const { key, name, Icon, rows } = section;
    const column = wide && key !== -1;
    if (!column && !rows.length && !dragging && !planning) return null;
    return (
      <section
        key={key}
        data-group={key}
        aria-label={name}
        className={
          "session" +
          (column ? " board-column" : wide ? " board-strip" : "") +
          (marker?.key === key ? " drop-target" : "")
        }
      >
        <div className="session-title">
          {key < 0 ? <Icon size={19} strokeWidth={2.5} /> : <SessionBadge slot={key} />}
          <h3>{name}</h3>
          {key === 1 && <small>11h – 19h</small>}
          <span className="bubble">{rows.length}</span>
          <i />
          {!planning && (
            <button className="plain" aria-label={"Thêm vào " + name} onClick={() => onAdd(key)}>
              <Plus size={17} />
            </button>
          )}
        </div>
        {rows.map((t) => taskRow(t, section))}
        {marker?.key === key && !marker.before && (!wide || key !== -1) && <div className="insert end" />}
        {!rows.length &&
          (column ? (
            <button
              className="target column-empty"
              aria-label={"Thêm việc vào " + name}
              onClick={() => onAdd(key)}
            >
              <Plus size={18} /> {dragging ? "Thả vào đây" : "Thêm việc"}
            </button>
          ) : (
            <div className="target">Thả vào đây</div>
          ))}
        {column && (
          <span className="column-art" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
        )}
      </section>
    );
  }

  function doneSession({ key, label, Icon, finished, rows }) {
    const total = rows.length + finished.length;
    if (!total) return null;
    const percent = Math.round((100 * finished.length) / total);
    return (
      <section key={key} className="done-session" data-done-session={key} aria-label={label}>
        <div className="done-summary">
          <Icon aria-hidden="true" size={15} strokeWidth={2.5} />
          <h4>{label}</h4>
          <span className="done-track" aria-hidden="true">
            <i style={{ transform: `scaleX(${finished.length / total})` }} />
          </span>
          <span className="done-count">
            {finished.length}/{total}
          </span>
          <strong className="done-percent">{percent}%</strong>
        </div>
        {finished.map((t) => taskRow(t))}
      </section>
    );
  }

  const completed = !planning && (wide || items.length > 0) && (
    <section
      className={
        "session completed-group" +
        (wide ? " board-column" : "") +
        (marker?.key === "done" ? " drop-target" : "")
      }
      aria-label="Đã xong"
      data-completed={wide || undefined}
    >
      <button
        className="session-title done-toggle"
        disabled={!items.length}
        aria-expanded={!collapsed || !items.length}
        onClick={() => setCollapsed(!collapsed)}
      >
        <SessionBadge slot={3} />
        <strong>Đã xong</strong>
        <span className="bubble">{done.length}</span>
        <i />
        {!!items.length && <ChevronDown size={18} />}
      </button>
      {!collapsed && groups.map(doneSession)}
      {wide && !items.length && <div className="target column-empty">Chưa có việc hoàn thành</div>}
      {wide && dragging && <div className="target complete-drop">Thả để hoàn thành</div>}
      {wide && (
        <span className="column-art" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
      )}
    </section>
  );

  // Keep a dragged card's source stationary. New empty targets are appended
  // after the active groups and never inserted above an existing card.
  const ordered = planning
    ? groups
    : [...groups].sort((a, b) => Number(!a.rows.length) - Number(!b.rows.length));
  return (
    <div ref={root} className={"board" + (wide ? " board-wide" : "") + (dragging ? " dragging" : "")}>
      <span hidden id={helpId}>
        Kéo để di chuyển, hoặc dùng phím lên xuống trong nhóm, trái phải chuyển buổi.
      </span>
      {wide ? groups.slice(0, 3).map(session) : ordered.map(session)}
      {wide && completed}
      {!wide && !planning && !active.length && (
        <div className="empty">
          <CircleCheck size={29} />
          <strong>{done.length ? "Tuyệt vời, bạn đã xong hết việc!" : "Một ngày còn trống"}</strong>
          <button className="soft-btn" onClick={() => onAdd(-1)}>
            + Thêm việc
          </button>
        </div>
      )}
      {wide && !!groups[3].rows.length && session(groups[3])}
      {undated.length > 0 && !planning && (
        <section className={"session undated" + (wide ? " board-strip" : "")}>
          <div className="session-title">
            <CalendarX2 size={18} />
            <h3>Chưa có ngày</h3>
            <i />
          </div>
          {undated.map((task) => taskRow(task))}
        </section>
      )}
      {wide && !groups[3].rows.length && session(groups[3])}
      {!wide && completed}
    </div>
  );
}
