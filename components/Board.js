import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  ChevronDown,
  CircleCheck,
  Coffee,
  Ellipsis,
  GripVertical,
  Heart,
  MoonStar,
  Pin,
  Plus,
  Sun,
  Clock3,
  CalendarX2,
  Trash2,
} from "lucide-react";
import {
  flags,
  group,
  movePatches,
  sortDayTasks,
  sortTasks,
  targetAt,
  typeIndex,
  TYPES,
  LABELS,
} from "../lib/catalog";
import { taskBaseScore } from "../lib/analytics";
import { useFinishing } from "../lib/useFinishing";
import { inCollection, isWellbeing, useSkin } from "../lib/skin";
import { sound } from "../lib/sound";
import { Charm, FinishSeal } from "./Charms";
import { PinStar, PinSticker } from "./PinSticker";
import { SessionBadge } from "./SessionBadge";
import { TaskCheck } from "./TaskCheck";

const desktopQuery = "(min-width: 1100px)";
function position(el, board) {
  // Layout offsets ignore animations on the card and its parent column.
  let x = 0,
    y = 0;
  for (let node = el; node && node !== board; node = node.offsetParent) {
    x += node.offsetLeft;
    y += node.offsetTop;
  }
  return { x, y };
}

// Only animate the edge and pinned fill when the card is near the viewport. React
// clears the observer subscription on completion, reparenting or removal.
let orbitObserver;
function observeOrbit(node) {
  if (!node) return;
  if (typeof IntersectionObserver === "undefined") {
    node.dataset.visible = "";
    return;
  }
  orbitObserver ??= new IntersectionObserver(
    (entries) => {
      for (const entry of entries) entry.target.toggleAttribute("data-visible", entry.isIntersecting);
    },
    { rootMargin: "32px" },
  );
  orbitObserver.observe(node);
  return () => orbitObserver.unobserve(node);
}

const empty = [];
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
  onShift,
  onDelete,
  onEdit,
  onToggle,
  onPin,
  onAdd,
  today,
  planning = false,
  past = false,
  undated = empty,
}) {
  const skin = useSkin();
  const simple = !planning && isWellbeing(skin);
  // The illustrated paper themes use a moving icon without a traced contour.
  const traceEdge = !inCollection(skin);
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
  // Pointer movement only changes the insertion marker. Reuse the sorted lanes
  // and their layout signature until the underlying list changes.
  const { groups, doneCount, pending, layout } = useMemo(() => {
    const { bySession, doneCount, pending } = sortDayTasks(items, mode, finishing);
    const groups = sections.map(([key, name, Icon, label]) => ({
      key,
      name,
      Icon,
      label,
      ...bySession.get(key),
    }));
    const layout = JSON.stringify([
      ...groups.map((g) => g.rows.map((t) => [t.id, group(t, mode), t.planOrder, t.done])),
      ...groups.map((g) => g.finished.map((t) => t.id)),
      undated.map((t) => t.id),
    ]);
    return { groups, doneCount, pending, layout };
  }, [items, mode, finishing, undated]);
  // A review of a past day gives the space from idle lanes to the work
  // finished that day. Keep the original groups intact for keyboard moves.
  const recap = past && !planning && doneCount > 0;
  const idle = recap ? groups.filter((g) => g.key >= 0 && !g.rows.length) : empty;
  const span = 1 + idle.length;
  const doneLanes = recap ? groups.filter((g) => g.finished.length).length : 0;
  const doneColumns = Math.min(span, 3, doneLanes === 1 ? doneCount : doneLanes);
  const latest = useRef();
  latest.current = { groups, items, mode, onMove, onToggle, pending };

  useLayoutEffect(() => {
    const board = root.current;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      lastPositions.current.clear();
      return;
    }
    const positions = new Map();
    const moves = [];
    const bounds = board.getBoundingClientRect();
    // Board-local offsets keep a change in header, toolbar or scroll height from
    // reanimating the entire day. Do not fly cards across the viewport on undo.
    for (const el of board.querySelectorAll("[data-row]")) {
      const now = { ...position(el, board), leaving: el.classList.contains("finishing") };
      const previous = lastPositions.current.get(el.dataset.row);
      positions.set(el.dataset.row, now);
      if (drag.current || !previous || previous.leaving || now.leaving) continue;
      const dx = previous.x - now.x,
        dy = previous.y - now.y;
      if (Math.abs(dx) < 2 && Math.abs(dy) < 2) continue;
      if (!previous.drop && (dx || Math.abs(dy) > 180)) continue;
      if (now.y + bounds.top > innerHeight || now.y + bounds.top < -200) continue;
      moves.push({ el, dx, dy });
    }
    for (const { el, dx, dy } of moves) {
      el.animate([{ transform: `translate3d(${dx}px,${dy}px,0)` }, { transform: "none" }], {
        duration: 185,
        easing: "cubic-bezier(.2,.65,.28,1)",
      });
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
      const bounds = root.current.getBoundingClientRect();
      lastPositions.current.set(task.id, {
        drop: true,
        x: pointer.box.left + pointer.x - pointer.originX - bounds.left,
        y: pointer.box.top + pointer.y - pointer.originY - bounds.top,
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
      const scrollArea = scrollParent || document.scrollingElement;
      const canScroll =
        speed < 0
          ? scrollArea.scrollTop > 0
          : speed > 0 && scrollArea.scrollTop + scrollArea.clientHeight < scrollArea.scrollHeight - 1;
      if (canScroll) scrollArea.scrollBy(0, speed);
      d.ghost.style.transform = `translate3d(${d.box.left + d.x - d.originX}px,${d.box.top + d.y - d.originY}px,0)`;
      d.hitTest();
      // Keep scrolling at an edge, but don't measure the whole list while stationary.
      d.frame = canScroll ? requestAnimationFrame(frame) : null;
    }
    d.schedule = () => {
      if (d.frame == null) d.frame = requestAnimationFrame(frame);
    };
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
      d.ghost.classList.add("flying");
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
    if (d.ghost) d.schedule();
    else if (Math.hypot(d.x - d.originX, d.y - d.originY) > 6) d.start();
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
              <Charm urgent />
              Khẩn
            </span>
          )}
          {important && (
            <span className="important">
              <Charm />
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
        data-category={simple ? TYPES[kind] || "neutral" : undefined}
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
        {leaving && <FinishSeal />}
        {!planning && !task.done && !leaving && (pinned || (!simple && (urgent || important))) && (
          <span ref={observeOrbit} className="task-orbit" aria-hidden="true">
            {traceEdge && (
              <svg className="thread" width="100%" height="100%" fill="none" focusable="false">
                <rect className="wash" width="100%" height="100%" rx="12" pathLength="100" />
                <rect className="stroke" width="100%" height="100%" rx="12" pathLength="100" />
                <rect className="nib" width="100%" height="100%" rx="12" pathLength="100" />
              </svg>
            )}
          </span>
        )}
        {pinned && !task.done && !leaving && (
          <>
            <span className="pin-gradient" aria-hidden="true" />
            <PinStar />
          </>
        )}
        {(urgent || important) && <span className="priority-stripes" aria-hidden="true" />}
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
            {simple && (skin === "trail" || skin === "peach") && (
              <PinSticker type={TYPES[kind] || "neutral"} badge />
            )}
            {simple && skin === "haze" && <img alt="" src="/buddies/haze.svg" width="42" height="42" />}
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
            date={task.date || today}
            onShift={leaving || temp ? undefined : (offset) => onShift(task, offset)}
            label={(task.done ? "Bỏ hoàn thành " : "Hoàn thành ") + title}
            onChange={() => {
              if (task.date && !task.done) setCollapsed(false);
              check(task);
            }}
          >
            {content}
          </TaskCheck>
        )}
        {simple && skin === "trail" && !task.done && task.date && task.date <= today && (
          <span className="potential" aria-label={taskBaseScore(task) + " điểm khi hoàn thành"}>
            {taskBaseScore(task)}
            <Heart size={14} fill="currentColor" stroke="none" />
          </span>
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
            type="button"
            className="plain quick-delete"
            disabled={temp || leaving}
            aria-label={"Xóa " + title}
            title="Xóa công việc · Có thể hoàn tác"
            onClick={() => onDelete(task)}
          >
            <Trash2 size={16} strokeWidth={1.65} />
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

  // Keep cards as direct, keyed children so inserting a heading never
  // remounts a focused card or adds a draggable slot.
  function taskRows(rows, section, headingLevel = 4) {
    const counts = new Map();
    if (mode === "priority") {
      for (const task of rows) {
        if (!flags(task).pinned) break;
        const kind = typeIndex(task.taskType);
        counts.set(kind, (counts.get(kind) || 0) + 1);
      }
    }
    if (counts.size < 2) return rows.map((task) => taskRow(task, section));

    const children = [];
    let index = 0;
    for (const [kind, count] of counts) {
      const label = LABELS[kind] || "Khác";
      children.push(
        <div
          key={"pins-" + kind}
          className="pin-label"
          style={{ "--type": "var(--" + (TYPES[kind] || "neutral") + ")" }}
          role="heading"
          aria-level={headingLevel}
          aria-label={label + " · " + count + " việc ghim"}
        >
          <Pin size={13} aria-hidden="true" />
          {label}
          <span>{count}</span>
        </div>,
      );
      for (let i = 0; i < count; i++) children.push(taskRow(rows[index++], section));
    }
    if (index < rows.length) children.push(<div key="end-pins" className="pin-divider" aria-hidden="true" />);
    while (index < rows.length) children.push(taskRow(rows[index++], section));
    return children;
  }

  function session(section) {
    const { key, name, Icon, rows } = section;
    const column = wide && key !== -1;
    if (recap && key >= 0 && !rows.length) return null;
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
        {taskRows(rows, section)}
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
        {taskRows(finished, null, 5)}
      </section>
    );
  }

  // Compact add controls remain drop targets even while the list is folded.
  const shortcuts = idle.length > 0 && (
    <div className="recap-adds">
      {idle.map(({ key, label, name }) => (
        <button
          key={key}
          data-group={key}
          aria-label={"Thêm việc vào " + name}
          className={marker?.key === key ? "drop-target" : ""}
          onClick={() => onAdd(key)}
        >
          <Plus size={15} aria-hidden="true" />
          {label}
        </button>
      ))}
    </div>
  );
  const completed = !planning && (wide || items.length > 0) && (
    <section
      className={
        "session completed-group" +
        (wide ? " board-column" : "") +
        (marker?.key === "done" ? " drop-target" : "")
      }
      aria-label="Đã xong"
      data-completed={wide || undefined}
      style={recap && wide ? { gridColumn: "span " + span } : undefined}
    >
      <button
        className="session-title done-toggle"
        disabled={!items.length}
        aria-expanded={!collapsed || !items.length}
        onClick={() => setCollapsed(!collapsed)}
      >
        <SessionBadge slot={3} />
        <strong>Đã xong</strong>
        <span className="bubble">{doneCount}</span>
        <i />
        {!!items.length && <ChevronDown size={18} />}
      </button>
      {!collapsed &&
        (recap && wide ? (
          <div className="done-columns" style={{ "--columns": doneColumns }}>
            {groups.map(doneSession)}
          </div>
        ) : (
          groups.map(doneSession)
        ))}
      {wide && !items.length && <div className="target column-empty">Chưa có việc hoàn thành</div>}
      {wide && dragging && <div className="target complete-drop">Thả để hoàn thành</div>}
    </section>
  );

  // Keep a dragged card's source stationary. New empty targets are appended
  // after the active groups and never inserted above an existing card.
  const ordered = planning
    ? groups
    : [...groups].sort((a, b) => Number(!a.rows.length) - Number(!b.rows.length));
  return (
    <div
      ref={root}
      className={"board" + (wide ? " board-wide" : "") + (dragging ? " dragging" : "")}
      data-recap={recap || undefined}
    >
      <span hidden id={helpId}>
        Kéo để di chuyển, hoặc dùng phím lên xuống trong nhóm, trái phải chuyển buổi.
      </span>
      {wide && shortcuts}
      {wide ? groups.slice(0, 3).map(session) : ordered.map(session)}
      {wide && completed}
      {!wide && !planning && !recap && doneCount === items.length && (
        <div className="empty">
          <CircleCheck size={29} />
          <strong>{doneCount ? "Tuyệt vời, bạn đã xong hết việc!" : "Một ngày còn trống"}</strong>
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
          {taskRows(mode === "priority" ? sortTasks(undated, mode) : undated)}
        </section>
      )}
      {wide && !groups[3].rows.length && session(groups[3])}
      {!wide && completed}
      {!wide && shortcuts}
    </div>
  );
}
