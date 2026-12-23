import { useState } from "react";
import { Check, Trash2, Pin, Plus, ArrowRight, ArrowLeft } from "lucide-react";
import { TASK_TYPES, PRIORITIES, SESSIONS, TYPES, LABELS, typeIndex, advance, flags } from "../lib/catalog";
import { requestJson } from "../lib/planner-store";
import { usePlanner } from "./PlannerProvider";
import { Board } from "./Board";
import { taskBaseScore } from "../lib/analytics";
import { sound } from "../lib/sound";

const toggle = (list, x) => (list.includes(x) ? list.filter((v) => v !== x) : [...list, x]);
const icons = [
  "💼",
  "💻",
  "🎬",
  "📞",
  "✨",
  "🎨",
  "📚",
  "🍎",
  "🌱",
  "🎵",
  "☕",
  "🧹",
  "🙏",
  "💪",
  "🏸",
  "💰",
];
export function Editor({ task, date, session, close, projects, refreshProjects, quick }) {
  const p = usePlanner();
  const [initial] = useState(
    () =>
      task || {
        name: "",
        taskType: null,
        project: [],
        priority: [],
        date,
        session: SESSIONS[session] || null,
        planTier: null,
        icon: "",
      },
  );
  const [restored, restore] = useState(() => task && p.errors.find((e) => e.draft?.id === task.id));
  const [draft, set] = useState(() => ({ ...initial, ...restored?.draft.patch }));
  const [busy, wait] = useState(false);
  const [remove, confirm] = useState(false);
  const [project, input] = useState(null);
  const [error, fail] = useState("");
  const changed = (k, v) => set((prev) => ({ ...prev, [k]: v }));
  const missing = task && !p.tasks.some((t) => t.id === task.id);
  const { urgent, important, pinned } = flags(draft);
  const projectChoices = [...new Set([...draft.project, ...projects])];
  async function createProject() {
    if (!project?.trim() || busy) return;
    wait(true);
    fail("");
    try {
      const data = await requestJson("/api/projects", { method: "POST", body: { name: project } });
      refreshProjects(data.projects);
      changed("project", [...new Set([...draft.project, data.name])]);
      input(null);
    } catch (e) {
      fail(e.message);
    } finally {
      wait(false);
    }
  }
  function save() {
    if (!draft.name.trim() || missing || busy) return;
    const values = { ...draft, name: draft.name.trim() };
    const diff = Object.fromEntries(
      Object.entries(values).filter(([key, v]) => JSON.stringify(v) !== JSON.stringify(initial[key])),
    );
    if (restored) p.discardError(restored.id);
    if (task && !Object.keys(diff).length) return close();
    if (task && ("session" in diff || "date" in diff)) diff.planOrder = null;

    // Enqueuing commits the optimistic overlay before closing. The store owns
    // the draft and idempotent retry, independent of this dialog's lifetime.
    const saved = task ? p.updateTask(task.id, diff, initial) : p.createTask(values);
    close();
    void saved.then((ok) => {
      if (ok) sound(task ? "save" : "add");
    });
  }
  const shift = (amount) => changed("date", advance(draft.date || date, amount));
  return (
    <form
      className="editor"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <div className="modal-body">
        <fieldset disabled={busy || missing}>
          {restored && (
            <div className="hint" role="alert">
              Bản nháp chưa lưu.
              {restored.conflict && " Công việc đã được sửa ở nơi khác. Kiểm tra trước khi lưu lại."}
              <button
                type="button"
                className="soft-btn"
                onClick={() => {
                  p.discardError(restored.id);
                  restore(null);
                  set(initial);
                }}
              >
                Dùng bản hiện tại
              </button>
            </div>
          )}
          <label>
            Tên công việc
            <input
              placeholder="Bạn muốn làm gì?"
              value={draft.name}
              maxLength={2000}
              autoFocus={!quick}
              required
              onChange={(e) => changed("name", e.target.value)}
            />
          </label>
          {!task && (
            <details>
              <summary>{draft.icon || "☀️"} Chọn biểu tượng</summary>
              <div className="choices">
                {icons.map((icon) => (
                  <button
                    type="button"
                    key={icon}
                    aria-pressed={draft.icon === icon}
                    onClick={() => changed("icon", draft.icon === icon ? "" : icon)}
                  >
                    {icon}
                  </button>
                ))}
              </div>
            </details>
          )}
          <label htmlFor="due">Ngày thực hiện</label>
          <div className="date-field">
            <button type="button" className="plain" aria-label="Dời sang hôm trước" onClick={() => shift(-1)}>
              <ArrowLeft size={18} />
            </button>
            <input
              id="due"
              type="date"
              max="9999-12-31"
              value={draft.date || ""}
              onChange={(e) => changed("date", e.target.value || null)}
            />
            <button type="button" className="plain" aria-label="Dời sang hôm sau" onClick={() => shift(1)}>
              <ArrowRight size={18} />
            </button>
            <button type="button" className="soft-btn" onClick={() => changed("date", p.today)}>
              Hôm nay
            </button>
          </div>
          <h3>Buổi</h3>
          <div className="choices">
            {SESSIONS.map((s) => (
              <button
                type="button"
                key={s}
                aria-pressed={draft.session === s}
                onClick={() => changed("session", s === draft.session ? null : s)}
              >
                {s}
              </button>
            ))}
          </div>
          <h3>Ưu tiên</h3>
          <div className="choices">
            <button
              type="button"
              aria-pressed={pinned}
              onClick={() => changed("planTier", pinned ? "optional" : "must")}
            >
              <Pin size={14} />
              Ghim
            </button>
            {PRIORITIES.map((priority, i) => {
              const on = i === 0 ? urgent : important;
              return (
                <button
                  type="button"
                  key={priority}
                  aria-pressed={on}
                  onClick={() =>
                    changed(
                      "priority",
                      on
                        ? draft.priority.filter((v) => !(i === 0 ? /urgent/i : /important/i).test(v))
                        : [...draft.priority, priority],
                    )
                  }
                >
                  <i style={{ background: i === 0 ? "var(--urgent-color)" : "var(--important-color)" }} />
                  {i === 0 ? "Khẩn" : "Quan trọng"}
                </button>
              );
            })}
          </div>
          <h3>Loại công việc</h3>
          <div className="choices">
            {TASK_TYPES.map((type, i) => {
              const on = typeIndex(draft.taskType) === i;
              return (
                <button
                  key={type}
                  type="button"
                  aria-pressed={on}
                  onClick={() => changed("taskType", on ? null : type)}
                >
                  <i style={{ background: "var(--" + TYPES[i] + ")" }} />
                  {LABELS[i]}
                </button>
              );
            })}
          </div>
          <h3>Dự án</h3>
          <div className="choices project-choices" role="group" aria-label="Dự án">
            {projectChoices.map((v) => (
              <button
                type="button"
                key={v}
                aria-pressed={draft.project.includes(v)}
                onClick={() => changed("project", toggle(draft.project, v))}
              >
                {draft.project.includes(v) && <Check size={14} strokeWidth={3} aria-hidden="true" />}
                {v}
              </button>
            ))}
            <button type="button" onClick={() => input(project == null ? "" : null)}>
              <Plus size={15} />
              Dự án mới
            </button>
          </div>
          {project != null && (
            <div className="date-field new-project">
              <input
                autoFocus
                value={project}
                aria-label="Tên dự án mới"
                maxLength={100}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    createProject();
                  }
                }}
                placeholder="Tên dự án mới"
                onChange={(e) => input(e.target.value)}
              />
              <button type="button" disabled={!project.trim()} className="soft-btn" onClick={createProject}>
                Tạo
              </button>
            </div>
          )}
        </fieldset>
      </div>
      {(missing || error) && (
        <p className="error" role="alert">
          {missing ? "Công việc đã bị xóa trên thiết bị khác." : error}
        </p>
      )}
      <footer>
        {task && (
          <button
            type="button"
            className="plain danger"
            disabled={busy || missing}
            aria-label="Xóa công việc"
            onClick={async () => {
              if (!remove) return confirm(true);
              wait(true);
              if (await p.deleteTask(task.id)) close();
              else {
                wait(false);
                fail("Chưa thể xóa công việc.");
              }
            }}
          >
            <Trash2 size={17} />
            {remove ? "Xác nhận xóa" : ""}
          </button>
        )}
        {!remove && <small>+{taskBaseScore(draft)} điểm</small>}
        <button type="submit" className="primary" disabled={!draft.name.trim() || busy || missing}>
          {busy ? "Đang lưu…" : task ? "Lưu thay đổi" : "Thêm việc"}
        </button>
      </footer>
    </form>
  );
}

export function PlanDay({ items, close, notify }) {
  const planner = usePlanner();
  const [original] = useState(() => items.filter((t) => !t.done && !t.id.startsWith("temp-")));
  const [draft, setDraft] = useState(original);
  const [error, fail] = useState("");
  const [busy, wait] = useState(false);
  const change = (patches) =>
    setDraft((old) => old.map((t) => ({ ...t, ...patches.find((p) => p.id === t.id) })));
  async function commit() {
    const patches = [];
    for (const [i, t] of draft.entries()) {
      const old = original[i];
      const live = items.find((v) => v.id === t.id);
      const diff = { id: t.id };
      for (const k of ["session", "planTier", "planOrder"]) {
        if (t[k] === old[k] || live?.[k] === t[k]) continue;
        if (!live || live.done || live[k] !== old[k])
          return fail("Lịch đã thay đổi trên thiết bị khác. Hãy mở lại kế hoạch.");
        diff[k] = t[k];
      }
      if (Object.keys(diff).length > 1) patches.push(diff);
    }
    wait(true);
    if (await planner.planBatch(patches)) {
      sound("save");
      notify("Đã cập nhật kế hoạch");
      close();
    } else {
      fail("Có việc chưa lưu được. Chọn lưu lại để thử phần còn thiếu.");
      wait(false);
    }
  }
  return (
    <>
      <div className="modal-body" inert={busy}>
        <p className="hint">Kéo để đổi buổi và thứ tự. Chạm vào việc để ghim lên đầu nhóm ưu tiên.</p>
        <Board
          items={draft}
          mode="session"
          onMove={change}
          onPin={(t) => change([{ id: t.id, planTier: t.planTier === "must" ? "optional" : "must" }])}
          planning
        />
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <footer>
        <span>{draft.filter((t) => t.planTier === "must").length} việc đã ghim</span>
        <button className="primary" onClick={commit} disabled={busy}>
          {busy ? "Đang lưu…" : "Lưu kế hoạch"}
        </button>
      </footer>
    </>
  );
}
