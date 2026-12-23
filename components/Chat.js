import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ArrowUp, CalendarDays, Folders, ListChecks, NotebookPen, RotateCcw, Sparkles } from "lucide-react";
import { PlannerSyncNotice, usePlanner } from "./PlannerProvider";
import { compactChatContext, prepareChatEdit, readOnlyChat } from "../lib/chat-context";
import { typeIndex, LABELS } from "../lib/catalog";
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
  if (field === "taskType" && typeIndex(v) === 1) return LABELS[1];
  if (field === "done") return v ? "Đã xong" : "Chưa xong";
  if (field === "planTier") return v === "must" ? "Ghim" : v === "optional" ? "Để dành" : "Bỏ ghim";
  if (Array.isArray(v)) return v.join(", ") || "Trống";
  return v || "Trống";
};
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const find = (planner, id) => planner.getSnapshot().tasks.find((t) => t.id === id);

function revealMessage(bubble, assistant, actions) {
  if (!bubble.animate || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const easing = "cubic-bezier(.2,.76,.25,1)";
  if (!assistant) {
    bubble.animate([{ opacity: 0.35 }, {}], { duration: 160, easing });
    return;
  }
  bubble.animate(
    [
      {
        opacity: 0.35,
        transform: "translateY(10px) scaleX(.96)",
        borderBottomLeftRadius: "18px",
        backgroundColor: "color-mix(in srgb, var(--accent) 15%, var(--soft))",
      },
      { opacity: 1, offset: 0.58 },
      {},
    ],
    { id: "chat-reply", duration: 360, easing },
  );
  if (actions?.childElementCount) {
    actions.animate([{ opacity: 0.5, transform: "translateY(5px)" }, {}], {
      id: "chat-actions",
      duration: 230,
      delay: 65,
      fill: "backwards",
      easing,
    });
  }
}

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

export default function Chat({
  thread,
  tasks,
  projects = [],
  selectedDate,
  today,
  refreshProjects,
  notify,
  onOpenTask,
}) {
  const planner = usePlanner();
  const [messages, setMessages] = useState(() => thread.current?.messages || []);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState("");
  const [managing, setManaging] = useState(false);
  const [preview, setPreview] = useState(null);
  const [undo, setUndo] = useState(null);
  const [savedIds, setSavedIds] = useState([]);
  const savedTasks = savedIds.map((id) => tasks.find((t) => t.id === id)).filter(Boolean);
  const [retry, setRetry] = useState(null);
  const [error, setError] = useState("");
  const stream = useRef(null),
    log = useRef(null),
    results = useRef(null),
    shown = useRef(null),
    request = useRef(null),
    previous = useRef(thread.current?.previous),
    focus = useRef(thread.current?.focus || []);
  const stats = useMemo(() => compareDay(tasks, today), [tasks, today]);
  const append = (content, role = "assistant", clarifying = false) =>
    setMessages((m) => [...m, { content, role, ...(clarifying ? { clarifying } : {}) }]);

  // Keep the last exchange in memory when opening task details. The parent
  // resets it on a date change. Never persist the conversation to storage.
  useLayoutEffect(() => {
    if (messages.at(-1)?.role === "assistant")
      thread.current = { messages: messages.slice(-10), previous: previous.current, focus: focus.current };
  }, [messages, thread]);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(pendingRename));
      if (saved?.token && saved.kind === "rename") setPreview(saved);
    } catch {}
    return () => request.current?.abort();
  }, []);
  useLayoutEffect(() => {
    const el = stream.current;
    if (managing || preview) {
      el.scrollTop = 0;
      return;
    }
    const message = messages.at(-1);
    const bubble = log.current?.lastElementChild;
    const assistant = message?.role === "assistant";
    // Short replies settle at the bottom. Keep the first line of a long reply in view.
    el.scrollTop = assistant && bubble ? bubble.offsetTop - 8 : el.scrollHeight;
    // Reopening the conversation from the project form remounts its entire history.
    if (!bubble || shown.current === message) return;
    shown.current = message;
    revealMessage(bubble, assistant, results.current);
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
    focus.current = [];
    previous.current = null;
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

  async function apply(rows, newProjects = [], created = new Map()) {
    setRetry(null);
    setBusy("Đang lưu…");
    setError("");
    setPreview(null);
    const stale = () => rows.some(({ before }) => before && !same(before, find(planner, before.id)));
    try {
      // Only create names explicitly approved by the server that are still
      // needed by this request. Retry only unfinished project creations.
      const needed = new Set(rows.flatMap(({ patch }) => patch.project || []));
      if (!stale()) {
        for (const name of new Set(newProjects)) {
          if (!needed.has(name) || created.has(name)) continue;
          setBusy("Đang tạo dự án “" + name + "”…");
          try {
            const saved = await requestJson("/api/projects", { method: "POST", body: { name } });
            if (!saved.name) throw new Error("Chưa nhận được tên dự án đã lưu.");
            created.set(name, saved.name);
            void refreshProjects?.(saved.projects);
          } catch (error) {
            setRetry(() => () => apply(rows, newProjects, created));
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
        rows.map(async (row) => {
          const { before, patch } = row;
          const id = before
            ? (await planner.updateTask(before.id, patch)) && before.id
            : await planner.createTask(patch);
          // Snapshot each acknowledgement before a later sync can change it
          // while the remaining operations in the batch are still saving.
          const snapshot = id && find(planner, id);
          return snapshot ? { ...row, snapshot } : null;
        }),
      );
      const saved = results.filter(Boolean);
      const partial = saved.length !== rows.length;
      const summary = partial
        ? "Đã lưu " + saved.length + "/" + rows.length + " việc. Chỉ thử lại phần lỗi bên dưới."
        : "Đã lưu " + saved.length + " thay đổi.";
      if (!saved.length) return append(summary);
      const ids = saved.map((row) => row.snapshot.id);
      focus.current = partial ? [] : ids;
      setSavedIds(ids);
      const [{ before, patch, snapshot }] = saved;
      const message =
        rows.length === 1 ? (before ? "Đã cập nhật “" : "Đã thêm “") + snapshot.name + "”" : summary;
      if (rows.length === 1) {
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
      } else append(summary);

      // Undo only acknowledged changes from this turn. A later edit on
      // another device takes precedence over the previously saved value.
      let undone = false;
      const revert = async () => {
        if (undone) return;
        undone = true;
        setUndo(null);
        setBusy("Đang hoàn tác…");
        try {
          const eligible = saved.filter((row) => same(row.snapshot, find(planner, row.snapshot.id)));
          const results = await Promise.all(
            eligible.map(({ before, snapshot, undo }) =>
              before ? planner.updateTask(snapshot.id, undo) : planner.deleteTask(snapshot.id),
            ),
          );
          const count = results.filter(Boolean).length;
          const info =
            count === saved.length
              ? "Đã hoàn tác."
              : "Đã hoàn tác " +
                count +
                "/" +
                saved.length +
                " việc." +
                (eligible.length < saved.length ? " Các việc đã thay đổi được giữ nguyên." : "");
          setSavedIds([]);
          focus.current = [];
          previous.current = null;
          append(info);
          notify?.(info);
        } finally {
          setBusy("");
        }
      };
      setUndo(() => revert);
      notify?.(message, revert);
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
    setSavedIds([]);
    setRetry(null);
    setBusy("Đang xem lịch…");
    append(content, "user");
    const controller = new AbortController();
    request.current = controller;
    try {
      const pending = previous.current;
      // A numbered choice refers to the list we actually showed, even if
      // a sync reordered the board. apply() checks this snapshot before saving.
      const numbered = pending && /#\d+/.test(messages.at(-1)?.content) && /#\d+|^\d+$/.test(content);
      const context = numbered
        ? pending.context
        : compactChatContext(tasks, today, {
            selectedDate,
            projects,
            query: pending ? pending.query + " " + content : content,
            focusIds: focus.current,
          });
      const source = numbered ? pending.tasks : tasks;
      // A partially removed batch must not silently become a single target.
      if (!numbered && context.focusRefs && context.focusRefs.length !== focus.current.length)
        delete context.focusRefs;
      const reply = await requestJson("/api/chat", {
        method: "POST",
        signal: controller.signal,
        body: { messages: [...messages.slice(-9), { role: "user", content }], context },
      });
      if (controller.signal.aborted) return;
      const clarifying = reply.needsClarification && !reply.noKey && reply.reply.includes("?");
      const refs = new Set(context.refs.map((t) => t.id));
      previous.current =
        clarifying || /#\d+/.test(reply.reply)
          ? { tasks: source.filter((t) => refs.has(t.id)), context, query: content }
          : null;
      if (!clarifying) focus.current = [];
      if (reply.needsClarification || readOnlyChat(content))
        return append(reply.reply, "assistant", !!clarifying);
      if (reply.project?.kind === "create") {
        if (reply.applyImmediately === false) return append(reply.reply);
        return await saveProject(reply.project);
      }
      if (reply.project) return await previewProject(reply.project);
      const rows = [
        ...(reply.tasks || []).map((patch) => ({ patch })),
        ...(reply.edits || []).map(({ id, patch }) => {
          const before = source.find((t) => t.id === id);
          if (!before || !context.refs.some((t) => t.id === id))
            throw new Error("Việc này đã thay đổi. Hãy thử lại.");
          return prepareChatEdit(before, patch);
        }),
      ];
      if (!rows.length) return append(reply.reply);
      previous.current = null;
      await apply(rows, reply.newProjects);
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
            <strong>{preview.kind === "rename" ? "Đổi tên dự án" : "Tạo dự án"}</strong>
            {preview.kind === "rename" ? (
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
                    send("Sắp xếp lại việc chưa xong cho tuần đang xem, chia đều các buổi còn trống.")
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
            <div role="log" aria-live="polite" ref={log}>
              {messages.map((m, i) => (
                <div className={m.role === "user" ? css.user : css.assistant} key={i}>
                  {m.content}
                </div>
              ))}
            </div>
            <div className={css.result} ref={results}>
              {retry && (
                <button disabled={!!busy} onClick={retry}>
                  Thử lưu lại
                </button>
              )}
              {savedTasks.map((task) => (
                <button key={task.id} disabled={!!busy} onClick={() => onOpenTask(task, true)}>
                  <NotebookPen size={15} /> Xem chi tiết{savedTasks.length > 1 ? " · " + task.name : ""}
                </button>
              ))}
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
          <span className={css.wave} aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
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
          <button className={css.primary} disabled={!!busy} onClick={() => saveProject()}>
            {preview.resume ? "Tiếp tục" : "Xác nhận"}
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
