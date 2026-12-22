import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowUp, CalendarDays, Folders, ListChecks, NotebookPen, RotateCcw, Sparkles } from "lucide-react";
import { PlannerSyncNotice, usePlanner } from "./PlannerProvider";
import { compactChatContext, prepareChatEdit } from "../lib/chat-context";
import { compareDay } from "../lib/analytics";
import { requestJson } from "../lib/planner-store";
import css from "./Chat.module.css";

const pendingRename = "dat-project-rename-v1";
const labels = {
  date: "Ngày",
  name: "Tên",
  session: "Buổi",
  done: "Trạng thái",
  project: "Dự án",
  planTier: "Ghim",
  priority: "Ưu tiên",
  taskType: "Loại",
};
const display = (field, v) => {
  if (field === "done") return v ? "Đã xong" : "Chưa xong";
  if (field === "planTier") return v === "must" ? "Ghim" : v === "optional" ? "Để dành" : "Bỏ ghim";
  if (Array.isArray(v)) return v.join(", ") || "Trống";
  return v || "Trống";
};
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const find = (planner, id) => planner.getSnapshot().tasks.find((t) => t.id === id);

function ProjectForm({ projects, submit, busy }) {
  const [from, setFrom] = useState("");
  const [name, setName] = useState("");
  return (
    <form
      className={css.panel}
      onSubmit={(e) => {
        e.preventDefault();
        void submit(from ? { kind: "rename", from, to: name.trim() } : { kind: "create", name: name.trim() });
      }}
    >
      <strong>Quản lý dự án</strong>
      <label>
        Thao tác
        <select value={from} onChange={(e) => setFrom(e.target.value)}>
          <option value="">Tạo dự án mới</option>
          {projects.map((p) => (
            <option key={p} value={p}>
              Đổi tên · {p}
            </option>
          ))}
        </select>
      </label>
      <label>
        Tên mới
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={100} required />
      </label>
      <button className={css.primary} disabled={busy || !name.trim()}>
        Xem trước
      </button>
    </form>
  );
}

function Change({ row, toggle }) {
  const { before, patch } = row;
  return (
    <label className={css.change}>
      <input type="checkbox" checked={row.selected} onChange={toggle} />
      <span>
        <strong>{before ? before.name : "Thêm · " + patch.name}</strong>
        {Object.entries(patch).map(
          ([key, value]) =>
            labels[key] &&
            (before || key !== "name") && (
              <small key={key}>
                {labels[key]} · {before && display(key, before[key]) + " → "}
                {display(key, value)}
              </small>
            ),
        )}
      </span>
    </label>
  );
}

export default function Chat({
  tasks,
  projects = [],
  selectedDate,
  today,
  refreshProjects,
  notify,
  onOpenTask,
}) {
  const planner = usePlanner();
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState("");
  const [managing, setManaging] = useState(false);
  const [preview, setPreview] = useState(null);
  const [undo, setUndo] = useState(null);
  const [savedId, setSavedId] = useState(null);
  const savedTask = savedId && tasks.find((t) => t.id === savedId);
  const [error, setError] = useState("");
  const stream = useRef(null),
    request = useRef(null),
    previous = useRef(null);
  const stats = useMemo(() => compareDay(tasks, today), [tasks, today]);
  const selected = preview?.rows?.filter((r) => r.selected) || [];
  const append = (content, role = "assistant") => setMessages((m) => [...m, { content, role }]);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(pendingRename));
      if (saved?.token && saved.kind === "rename") setPreview(saved);
    } catch {}
    return () => request.current?.abort();
  }, []);
  useEffect(() => {
    // Keep the first proposed change in view. The action bar remains visible
    // even when a long batch needs scrolling.
    const el = stream.current;
    el.scrollTop = managing || preview ? 0 : el.scrollHeight;
  }, [messages, busy, managing, !!preview, error]);

  async function previewProject(item) {
    setError("");
    setBusy("Đang kiểm tra dự án…");
    try {
      const data =
        item.kind === "rename"
          ? await requestJson("/api/projects", { method: "PATCH", body: { from: item.from, to: item.to } })
          : {};
      setPreview({ ...item, ...data });
      setManaging(false);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy("");
    }
  }

  async function saveProject(job = preview) {
    let options;
    setError("");
    setBusy("Đang lưu dự án…");
    try {
      if (job.kind === "create") {
        const saved = await requestJson("/api/projects", { method: "POST", body: { name: job.name } });
        options = saved.projects;
        append("Đã lưu dự án “" + saved.name + "”.");
      } else {
        // Persist only a confirmed operation. A failed chunk can be replayed
        // safely, even if the user closed the dialog or reloaded the page.
        do {
          job = { ...job, resume: true };
          try {
            localStorage.setItem(pendingRename, JSON.stringify(job));
          } catch {}
          setPreview(job);
          const { from, to, token } = job;
          const result = await requestJson("/api/projects", { method: "PATCH", body: { from, to, token } });
          if (result.preview) {
            const pending = { ...result.preview, kind: "rename", resume: false };
            try {
              localStorage.setItem(pendingRename, JSON.stringify(pending));
            } catch {}
            setPreview(pending);
            setError("Danh sách vừa được cập nhật. Hãy kiểm tra trước khi tiếp tục.");
            return;
          }
          if (!result.remaining) {
            options = result.projects;
            break;
          }
          if (!result.token || result.token === token)
            throw new Error("Không đọc được tiến độ. Hãy thử lại.");
          setBusy("Còn " + result.remaining + " việc…");
          job = { ...job, token: result.token, count: result.remaining, sample: [] };
        } while (true);
        try {
          localStorage.removeItem(pendingRename);
        } catch {}
        append("Đã đổi “" + job.from + "” thành “" + job.to + "”.");
      }
      setPreview(null);
      notify?.("Đã lưu dự án");
    } catch (e) {
      if (job.kind === "create") setPreview(job);
      setError(e.message);
    } finally {
      setBusy("");
      void refreshProjects?.(options);
      if (job.kind === "rename") void planner.sync({ full: true });
    }
  }

  async function apply(rows, newProjects = []) {
    setBusy("Đang lưu…");
    setError("");
    setPreview(null);
    const stale = () => rows.some(({ before }) => before && !same(before, find(planner, before.id)));
    try {
      // Only create names explicitly approved by the server that are still
      // needed by the selected rows. Never save a task with dropped tags.
      const needed = new Set(rows.flatMap(({ patch }) => patch.project || []));
      const created = new Map();
      if (!stale()) {
        for (const name of new Set(newProjects)) {
          if (!needed.has(name)) continue;
          setBusy("Đang tạo dự án “" + name + "”…");
          try {
            const saved = await requestJson("/api/projects", { method: "POST", body: { name } });
            if (!saved.name) throw new Error("Chưa nhận được tên dự án đã lưu.");
            created.set(name, saved.name);
            void refreshProjects?.(saved.projects);
          } catch (error) {
            setPreview({
              kind: "tasks",
              rows,
              newProjects,
              reply: "Chưa lưu công việc. Bạn có thể thử lại.",
            });
            setError(error.message);
            return;
          }
        }
      }
      if (created.size) {
        rows = rows.map((row) =>
          !row.patch.project
            ? row
            : {
                ...row,
                patch: {
                  ...row.patch,
                  project: [...new Set(row.patch.project.map((p) => created.get(p) || p))],
                },
              },
        );
        setBusy("Đang lưu…");
      }
      if (stale()) {
        setError("Lịch đã thay đổi. Hãy gửi lại yêu cầu để xem phương án mới.");
        return;
      }
      // The store handles optimistic writes, deduplication and retrying just
      // the failed operations. Never replay a whole AI turn on a save error.
      const results = await Promise.all(
        rows.map(async ({ before, patch }) => {
          if (!before) return planner.createTask(patch);
          return (await planner.updateTask(before.id, patch)) ? before.id : null;
        }),
      );
      const count = results.filter(Boolean).length;
      if (count !== rows.length) {
        append("Đã lưu " + count + "/" + rows.length + " việc. Chỉ thử lại phần lỗi bên dưới.");
      } else if (count === 1) {
        const { before, patch, undo } = rows[0];
        const snapshot = find(planner, results[0]);
        if (!snapshot) return setError("Công việc đã bị xóa trên thiết bị khác.");
        setSavedId(snapshot.id);
        const message = (before ? "Đã cập nhật “" : "Đã thêm “") + snapshot.name + "”";
        append(
          [
            message,
            ...Object.keys(patch)
              .filter((k) => labels[k] && k !== "name")
              .map((k) =>
                k === "project" ? "Dự án · " + display(k, snapshot.project) : display(k, patch[k]),
              ),
          ].join(" · "),
        );
        const revert = async () => {
          setUndo(null);
          if (!same(snapshot, find(planner, snapshot.id))) {
            setError("Việc vừa được chỉnh sửa. Mình giữ lại thay đổi mới nhất.");
            notify?.("Đã có thay đổi khác. Mình giữ lại bản mới nhất.");
            return;
          }
          const saved = before
            ? await planner.updateTask(snapshot.id, undo)
            : await planner.deleteTask(snapshot.id);
          if (saved) {
            setSavedId(null);
            append("Đã hoàn tác.");
            notify?.("Đã hoàn tác.");
          }
        };
        setUndo(() => revert);
        notify?.(message, revert);
      } else append("Đã lưu " + count + " thay đổi.");
    } finally {
      setBusy("");
    }
  }

  async function send(text) {
    const content = text.trim();
    if (!content || busy || preview) return;
    setInput("");
    setError("");
    setUndo(null);
    setSavedId(null);
    setBusy("Đang xem lịch…");
    append(content, "user");
    const controller = new AbortController();
    request.current = controller;
    try {
      const followUp = previous.current && /#\d+/.test(content);
      const context = followUp
        ? previous.current.context
        : compactChatContext(tasks, today, { selectedDate, projects, query: content });
      const source = followUp ? previous.current.tasks : tasks;
      previous.current = { tasks: source, context };
      const reply = await requestJson("/api/chat", {
        method: "POST",
        signal: controller.signal,
        body: { messages: [...messages.slice(-9), { role: "user", content }], context },
      });
      if (controller.signal.aborted) return;
      if (reply.needsClarification) return append(reply.reply);
      if (reply.project?.kind === "create" && reply.applyImmediately) return await saveProject(reply.project);
      if (reply.project) return await previewProject(reply.project);
      const rows = [
        ...(reply.tasks || []).map((patch) => ({ patch, selected: true })),
        ...(reply.edits || []).map(({ id, patch }) => {
          const before = source.find((t) => t.id === id);
          if (!before || !context.refs.some((t) => t.id === id))
            throw new Error("Việc này đã thay đổi. Hãy thử lại.");
          return { ...prepareChatEdit(before, patch), selected: true };
        }),
      ];
      if (!rows.length) return append(reply.reply);
      const newProjects = reply.newProjects || [];
      if (rows.length === 1 && reply.applyImmediately) return await apply(rows, newProjects);
      setPreview({ kind: "tasks", rows, newProjects, reply: reply.reply });
    } catch (e) {
      if (!controller.signal.aborted) {
        setError(e.message);
        setInput(content);
      }
    } finally {
      setBusy("");
    }
  }

  return (
    <section className={css.chat}>
      <div className={css.stream} ref={stream}>
        {managing ? (
          <ProjectForm projects={projects} busy={busy} submit={previewProject} />
        ) : preview ? (
          <div className={css.panel}>
            <strong>
              {preview.kind === "tasks"
                ? "Xem trước thay đổi"
                : preview.kind === "rename"
                  ? "Đổi tên dự án"
                  : "Tạo dự án"}
            </strong>
            {preview.kind === "tasks" ? (
              <>
                <span>{preview.reply}</span>
                {preview.newProjects
                  ?.filter((name) => selected.some((row) => row.patch.project?.includes(name)))
                  .map((name) => (
                    <small key={name}>Tạo dự án “{name}” và gắn vào việc đã chọn</small>
                  ))}
                {preview.rows.map((row, index) => (
                  <Change
                    key={index}
                    row={row}
                    toggle={() =>
                      setPreview({
                        ...preview,
                        rows: preview.rows.map((r, i) => (i === index ? { ...r, selected: !r.selected } : r)),
                      })
                    }
                  />
                ))}
              </>
            ) : preview.kind === "rename" ? (
              <>
                <b>
                  {preview.from} → {preview.to}
                </b>
                {preview.existingDestination && (
                  <strong>Đã có nhãn “{preview.to}” chưa sử dụng. Xác nhận để dùng nhãn này.</strong>
                )}
                <span>
                  Đổi nhãn trong Notion cho {preview.count} việc trên mọi ngày, kể cả việc đã xong. Các nhãn
                  khác giữ nguyên.
                </span>
                {preview.sample?.map((name, i) => (
                  <small key={i}>{name}</small>
                ))}
                {preview.resume && <span>Bạn có thể tiếp tục từ lần lưu gần nhất.</span>}
              </>
            ) : (
              <span>Thêm “{preview.name}” vào danh sách dự án trong Notion.</span>
            )}
          </div>
        ) : (
          <>
            <div className={css.welcome}>
              <Sparkles aria-hidden="true" size={23} />
              <h3>Chào Dat, mình giúp gì hôm nay?</h3>
              <span>
                Hôm nay · {stats.earned} điểm
                {stats.average != null &&
                  "   /   TB " +
                    stats.days +
                    " ngày trước · " +
                    stats.average.toLocaleString("vi-VN", { maximumFractionDigits: 1 })}
              </span>
            </div>
            {planner.isDemo && (
              <div className={css.prompts}>
                <small>Demo dùng lệnh mẫu, chưa kết nối Claude. Chọn một lệnh để sửa rồi gửi.</small>
                <button onClick={() => setInput("Thêm việc Làm poster, dự án Sao Mai")}>
                  <ListChecks size={18} /> Thêm việc kèm dự án
                </button>
                <button onClick={() => setInput("Gắn Gửi storyboard cho khách vào dự án Sao Mai")}>
                  <Folders size={18} /> Gắn dự án vào việc có sẵn
                </button>
              </div>
            )}
            {!planner.isDemo && !messages.length && (
              <div className={css.prompts}>
                <button onClick={() => send("Hôm nay nên làm gì trước? Chỉ gợi ý, không đổi lịch.")}>
                  <ListChecks size={18} /> Nên làm gì trước?
                </button>
                <button
                  onClick={() =>
                    send("Đề xuất sắp xếp lại việc chưa xong cho tuần đang xem, chia đều các buổi còn trống.")
                  }
                >
                  <CalendarDays size={18} /> Sắp xếp lại tuần
                </button>
                <button
                  onClick={() => send("So sánh năng suất hôm nay với trung bình và tóm tắt tuần đang xem.")}
                >
                  <Sparkles size={18} /> Nhìn lại năng suất
                </button>
              </div>
            )}
            <div role="log" aria-live="polite">
              {messages.map((m, i) => (
                <div className={m.role === "user" ? css.user : css.assistant} key={i}>
                  {m.content}
                </div>
              ))}
            </div>
            <div className={css.result}>
              {savedTask && (
                <button disabled={!!busy} onClick={() => onOpenTask(savedTask, true)}>
                  <NotebookPen size={15} /> Xem chi tiết
                </button>
              )}
              {undo && (
                <button disabled={!!busy} onClick={undo}>
                  <RotateCcw size={15} /> Hoàn tác
                </button>
              )}
            </div>
          </>
        )}
        <PlannerSyncNotice />
      </div>
      {busy && (
        <span role="status" className={css.info}>
          {busy}
        </span>
      )}
      {error && (
        <span role="alert" className={css.info}>
          {error}
        </span>
      )}
      {preview ? (
        <div className={css.actions}>
          <button
            disabled={!!busy}
            onClick={() => {
              setPreview(null);
              setError("");
            }}
          >
            {preview.resume ? "Để sau" : "Hủy"}
          </button>
          <button
            className={css.primary}
            disabled={!!busy || (preview.rows && !selected.length)}
            onClick={() => (preview.rows ? apply(selected, preview.newProjects) : saveProject())}
          >
            {preview.rows ? "Áp dụng (" + selected.length + ")" : preview.resume ? "Tiếp tục" : "Xác nhận"}
          </button>
        </div>
      ) : (
        <form
          className={css.actions}
          onSubmit={(e) => {
            e.preventDefault();
            void send(input);
          }}
        >
          <button
            type="button"
            className={css.projects}
            aria-label={managing ? "Trở lại" : "Dự án"}
            disabled={!!busy}
            onClick={() => {
              setError("");
              setManaging(!managing);
            }}
          >
            <Folders size={18} />
            {managing ? "Trở lại" : "Dự án"}
          </button>
          {!managing && (
            <>
              <input
                aria-label="Nhắn trợ lý"
                maxLength={2000}
                disabled={!!busy}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Nhập yêu cầu…"
              />
              <button className={css.primary} aria-label="Gửi" disabled={!!busy || !input.trim()}>
                <ArrowUp size={19} />
              </button>
            </>
          )}
        </form>
      )}
    </section>
  );
}
