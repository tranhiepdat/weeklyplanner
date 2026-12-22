import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  Check,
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
import { sound } from "../lib/sound";
import { TaskCheck } from "./TaskCheck";

const sections = [
  [0, "Buổi sáng", Sun],
  [1, "Office", Coffee],
  [2, "Buổi tối", MoonStar],
  [-1, "Chưa xếp buổi", Clock3],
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
  const helpId = planning ? "plan-drag-help" : "drag-help";
  const drag = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [marker, setMarker] = useState(null);
  const [collapsed, setCollapsed] = useState(false);
  const lastPositions = useRef(new Map());
  const active = items.filter((t) => !t.done);
  const done = items.filter((t) => t.done);
  const groups = sections.map(([key, name, Icon]) => ({
    key,
    name,
    Icon,
    rows: sortTasks(
      active.filter((t) => sessionIndex(t) === key),
      mode,
    ),
  }));
  const pending = active.some((t) => t.id.startsWith("temp-"));
  const layout = JSON.stringify(groups.map((g) => g.rows.map((t) => [t.id, group(t, mode), t.planOrder])));
  const latest = useRef();
  latest.current = { groups, items, mode, onMove, pending };

  useLayoutEffect(() => {
    const positions = new Map();
    const moves = [];
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    root.current.querySelectorAll("[data-row]").forEach((el) => {
      // offsetTop ignores transforms that may still be in flight when
      // Notion acknowledges the change or the user moves another task.
      const now = el.offsetTop;
      const previous = lastPositions.current.get(el.dataset.row);
      positions.set(el.dataset.row, now);
      if (!reduce && !drag.current && previous != null && Math.abs(previous - now) > 1)
        moves.push({ el, distance: Math.max(-150, Math.min(150, previous - now)) });
    });
    // Batch layout reads above before starting the first animation.
    for (const { el, distance } of moves) {
      el.animate([{ transform: "translateY(" + distance + "px)" }, { transform: "translateY(0)" }], {
        duration: 300,
        easing: "cubic-bezier(.2,.8,.25,1)",
      });
    }
    lastPositions.current = positions;
  }, [layout, mode, collapsed]);

  function drop(task, key, index) {
    const state = latest.current;
    if (state.pending) return;
    const patches = movePatches(state.items, task.id, key, index, state.mode);
    if (!patches.length) return;
    state.onMove(patches);
    sound("drop");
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
      if (speed) (scrollParent || window).scrollBy(0, speed);
      d.ghost.style.transform =
        "translate3d(" +
        (d.box.left + d.x - d.originX) +
        "px," +
        (d.box.top + d.y - d.originY) +
        "px,0) rotate(-1.5deg)";
      d.hitTest();
      d.frame = requestAnimationFrame(frame);
    }
    d.hitTest = () => {
      const { groups, mode } = latest.current;
      let nearest = null,
        best = Infinity;
      for (const el of root.current.querySelectorAll("[data-group]")) {
        const r = el.getBoundingClientRect();
        const dist = Math.max(0, r.top - d.y, d.y - r.bottom);
        if (dist < best) {
          nearest = el;
          best = dist;
        }
      }
      const bounds = root.current.getBoundingClientRect();
      if (!nearest || d.x < bounds.left - 24 || d.x > bounds.right + 24 || best > 60) {
        if (d.target) {
          d.target = null;
          setMarker(null);
        }
      } else {
        const key = Number(nearest.dataset.group);
        const rows = groups.find((g) => g.key === key).rows.filter((t) => t.id !== task.id);
        let raw = 0;
        nearest.querySelectorAll("[data-row]").forEach((el) => {
          if (el === row) return;
          const r = el.getBoundingClientRect();
          if (d.y > r.top + r.height / 2) raw++;
        });
        const index = targetAt(rows, task, mode, raw);
        // Explain why an attempted drop across priority/type groups snaps back.
        if (index !== raw && !d.ghost.dataset.hint) d.ghost.dataset.hint = "Chọn “Thủ công” để xếp tự do";
        if (index === raw && d.ghost.dataset.hint) delete d.ghost.dataset.hint;
        if (d.target?.key !== key || d.target?.index !== index) {
          d.target = { key, index, before: rows[index]?.id };
          setMarker(d.target);
        }
      }
    };
    d.start = () => {
      setDragging(true);
      d.ghost = row.cloneNode(true);
      d.ghost.className = "task flying";
      d.ghost.inert = true;
      d.ghost.removeAttribute("data-row");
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
    if (commit && d.target) drop(d.task, d.target.key, d.target.index);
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
  }, [mode, layout]);

  function taskRow(task, section) {
    const kind = typeIndex(task.taskType);
    const { pinned, urgent, important } = flags(task);
    const temp = task.id.startsWith("temp-");
    const marked = marker?.before === task.id;
    const title = task.name;
    const handle = section && !task.done;
    return (
      <div
        data-row={task.id}
        key={task.id}
        className={
          "task" + (task.done ? " completed" : "") + (marked ? " insert" : "") + (pinned ? " pinned" : "")
        }
        style={{ "--type": "var(--" + (TYPES[kind] || "neutral") + ")" }}
      >
        {handle && (
          <button
            className="grip plain"
            aria-label={"Di chuyển " + title}
            aria-describedby={helpId}
            disabled={pending}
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
        {!planning && (
          <TaskCheck
            checked={task.done}
            disabled={temp}
            label={(task.done ? "Bỏ hoàn thành " : "Hoàn thành ") + title}
            onChange={() => onToggle(task)}
          />
        )}
        <button
          className="task-content"
          disabled={temp}
          aria-label={(planning ? "Ghim " : "Sửa ") + title}
          onClick={() => (planning ? onPin(task) : onEdit(task))}
        >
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
            {task.done && task.session && <span>{task.session}</span>}
          </span>
        </button>
        {task.done ? (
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
            <Pin fill={pinned ? "currentColor" : "none"} size={17} />
          </button>
        )}
        {!planning && (
          <button
            className="plain more"
            disabled={temp}
            aria-label={"Thao tác " + title}
            onClick={() => onEdit(task, true)}
          >
            <Ellipsis size={19} />
          </button>
        )}
      </div>
    );
  }
  return (
    <div ref={root} className="board">
      <span hidden id={helpId}>
        Kéo để di chuyển, hoặc dùng phím lên xuống trong nhóm, trái phải chuyển buổi.
      </span>
      {/* Only append empty drop areas during a drag. Inserting them above
        the pointer would move cards into a different session. */}
      {(planning ? groups : [...groups].sort((a, b) => Number(!a.rows.length) - Number(!b.rows.length))).map(
        (section) => {
          const { key, name, Icon, rows } = section;
          if (!rows.length && !dragging && !planning) return null;
          return (
            <section key={key} data-group={key} className="session">
              <div className="session-title">
                <Icon size={19} strokeWidth={2.5} />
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
              {marker?.key === key && !marker.before && <div className="insert end" />}
              {!rows.length && <div className="target">Thả vào đây</div>}
            </section>
          );
        },
      )}
      {!planning && !active.length && (
        <div className="empty">
          <CircleCheck size={29} />
          <strong>{done.length ? "Tuyệt vời, bạn đã xong hết việc!" : "Một ngày còn trống"}</strong>
          <button className="soft-btn" onClick={() => onAdd(-1)}>
            + Thêm việc
          </button>
        </div>
      )}
      {undated.length > 0 && !planning && (
        <section className="session">
          <div className="session-title">
            <CalendarX2 size={18} />
            <h3>Chưa có ngày</h3>
            <i />
          </div>
          {undated.map((task) => taskRow(task))}
        </section>
      )}
      {done.length > 0 && !planning && (
        <section className="session completed-group">
          <button
            className="session-title done-toggle"
            aria-expanded={!collapsed}
            onClick={() => setCollapsed(!collapsed)}
          >
            <Check size={18} />
            <strong>Đã xong</strong>
            <span className="bubble">{done.length}</span>
            <i />
            <ChevronDown size={18} />
          </button>
          {!collapsed && done.map((t) => taskRow(t))}
        </section>
      )}
    </div>
  );
}
