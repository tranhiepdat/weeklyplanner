import { analyzeDay, compareDay, periodStats } from "./analytics.js";
import { advance, priorityRank, TASK_TYPES, TYPES, typeIndex, weekOf } from "./catalog.js";

export const normalize = (value) =>
  value.normalize("NFD").toLowerCase().replace(/\p{M}/gu, "").replaceAll("đ", "d").trim();
function canonicalType(type) {
  const i = typeIndex(type);
  return TYPES[i] === "parttime" || TYPES[i] === "freelance" ? TASK_TYPES[i] : type;
}
const round = (value) => (value == null ? null : Math.round(value * 10) / 10);

// Guard both ends of the request. Text-only questions and suggestions must
// remain read-only even if the model supplies an action alongside its answer.
export function readOnlyChat(message) {
  const text = normalize(message.replace(/dựng/giu, "render"));
  if (
    /\?|\b(dung|khong|chua|k) (can |muon |duoc |hay )?(luu|them|tao|doi|chinh sua|sua|chuyen|ghi|cap nhat|ap dung|thuc hien|sap xep|tick|ghim|danh dau|gan|day|sua lich)\b|\b(xong|hoan thanh|luu|them|doi|ghim) (roi )?chua\b/.test(
      text,
    )
  )
    return true;
  // A title such as “Tóm tắt báo cáo” following “Thêm việc” is a command.
  if (/^(them|tao) (viec|task|cong viec|du an|project) /.test(text)) return false;
  if (/^(thoi|bo qua|huy|cam on|thanks?|ok|duoc roi|khong can)( nhe| nha| ban| ban nhe)?[.!]*$/.test(text))
    return true;
  return (
    /\b(goi y|de xuat|xem truoc|tham khao|gia su|vi du|neu|co nen|nen lam|tai sao|bao nhieu|da xong chua|lam sao|nhu the nao|so sanh|tom tat|thong ke|phan tich|liet ke|cho minh xem|co may viec|nen uu tien|viec nao|ngay nao)\b/.test(
      text,
    ) || /^(what|when|which|how|why|should|suggest|recommend|show me|can you explain)\b/.test(text)
  );
}

// A manual slot belongs to one day and session only. Restore it, including
// zero, only as part of restoring that same task's original placement.
export function prepareChatEdit(before, changes) {
  const moved = ["date", "session"].some(
    (key) => Object.hasOwn(changes, key) && (changes[key] ?? null) !== (before[key] ?? null),
  );
  const patch = moved ? { ...changes, planOrder: null } : changes;
  const undo = Object.fromEntries(Object.keys(patch).map((key) => [key, before[key] ?? null]));
  return { before, patch, undo };
}

function stats(tasks, today, selectedDate) {
  const day = (date) => {
    const { average, days } = compareDay(tasks, date);
    return {
      date,
      ...analyzeDay(tasks.filter((t) => t.date === date)),
      previousAverage: round(average),
      days,
    };
  };
  const summary = { today: day(today) };
  if (selectedDate !== today) summary.selected = day(selectedDate);
  for (const period of ["week", "month", "year"]) {
    const { start, end, days, done, earned, average, cats } = periodStats(tasks, selectedDate, period, today);
    summary[period] = { start, end, days, done, earned, average: round(average), cats };
  }
  return summary;
}

// Match words, not substrings ("mai" must not match "email"). Calendar
// instructions on their own should never pull unrelated old work into chat.
const words = (s) => normalize(s).match(/[\p{L}\p{N}]+/gu) || [];
const common = new Set(
  (
    "minh ban giup dum cho toi hay nhe nha voi cua mot cai task viec cong do no nay kia vua roi " +
    "doi chuyen tu sang thanh vao them tao lam xong danh dau tick chua bo sua cap nhat xem lai " +
    "khong dung nho con can lich ngay hom mai qua thu tuan truoc sau buoi chieu office " +
    "ghim uu tien khan gap quan trong loai part time parttime freelance nhom du an project pj done update move"
  ).split(" "),
);
export function taskSearch(query) {
  const tokens = words(query);
  const text = " " + tokens.join(" ") + " ";
  const terms = new Set(tokens.filter((w) => w.length >= 2 && !common.has(w) && /\p{L}/u.test(w)));
  // Toneless "tuần" / "Tuân" and "đừng" / "dựng" coincide. Restore those
  // terms when their accents or a known name make them meaningful.
  if (text.includes(" cau tuan ") || /\btuân\b/iu.test(query.normalize("NFC"))) terms.add("tuan");
  if (text.includes(" ban dung ") || /\bdựng\b/iu.test(query.normalize("NFC"))) terms.add("dung");
  return (task) => {
    const title = words(task.name);
    const name = title.join(" ");
    const matched = new Set(title.filter((word) => terms.has(word)));
    const exact = matched.size > 0 && text.includes(" " + name + " ");
    let project = false;
    for (const label of task.project || []) {
      const parts = words(label);
      const key = parts.join(" ");
      if (!key) continue;
      const named = ["du an", "project", "pj"].some((prefix) =>
        text.includes(" " + prefix + " " + key + " "),
      );
      if (named || (parts.some((w) => terms.has(w)) && text.includes(" " + key + " "))) project = true;
      for (const word of parts) if (terms.has(word)) matched.add(word);
    }
    // Single short syllables are too weak unless the user named the whole item.
    const partial = matched.size > 1 || [...matched].some((w) => w.length >= 3 || /\d/.test(w));
    if (!exact && !project && !partial) return { score: 0 };
    // A title explicitly present in the request outranks recent chat focus.
    // A shared keyword or a project alone is weaker than a recent reference.
    const score = (exact ? 400 : project ? 160 : 80) + Math.min(3, matched.size) * 50;
    return { name, score };
  };
}

// Send small statistics and the best matching references. The complete task
// database, mood history and IDs beyond this shortlist stay on the device.
export function compactChatContext(
  tasks,
  today,
  { selectedDate = today, projects = [], query = "", focusIds = [] } = {},
) {
  const saved = tasks.filter((t) => t?.name && t.id && !t.id.startsWith("temp-"));
  const byType = Object.create(null),
    byProj = Object.create(null);
  const selectedWeek = weekOf(selectedDate);
  const recent = advance(today, -7);
  const workload = Object.create(null);
  for (const date of [...selectedWeek, ...Array.from({ length: 14 }, (_, i) => advance(today, i))]) {
    workload[date] = Object.create(null);
  }
  const search = query.trim() ? taskSearch(query) : null;
  const focus = new Set(focusIds);
  const candidates = [];
  const example = (group, key, name, limit) => {
    if (!key || key.length > 100 || (!group[key] && Object.keys(group).length >= 16)) return;
    const samples = (group[key] ||= []);
    if (samples.length < limit && !samples.includes(name)) samples.push(name.slice(0, 70));
  };
  for (const t of saved) {
    example(byType, canonicalType(t.taskType), t.name, 6);
    for (const p of t.project || []) example(byProj, p, t.name, 5);
    const load = workload[t.date];
    if (load && !t.done) {
      const slot = t.session || "Chưa xếp";
      load[slot] = (load[slot] || 0) + 1;
    }
    const { name, score } = search ? search(t) : { score: 0 };
    const focused = focus.has(t.id);
    const sameDay = t.date === selectedDate || t.date === today;
    if (!load && !score && !focused && t.date && !(t.date >= recent && t.date < today)) continue;
    const dateRank =
      score && t.date && query.includes(t.date) ? 50 : sameDay ? 30 : selectedWeek.includes(t.date) ? 15 : 0;
    const rank = Math.max(score, focused ? 380 : 0) + dateRank + (t.done ? 0 : 10) - priorityRank(t);
    candidates.push({ rank, t, name, focused, sameDay });
  }
  candidates.sort((a, b) => b.rank - a.rank);
  // Keep alternatives for disambiguation, without letting a daily recurring
  // task fill all 40 places and hide the current day's other work.
  const counts = new Map();
  const preferred = [],
    repeated = [];
  for (const row of candidates) {
    const recurring = row.name && !row.sameDay && !row.focused;
    const count = recurring ? counts.get(row.name) || 0 : 0;
    if (recurring) counts.set(row.name, count + 1);
    if (count >= 3) repeated.push(row);
    else preferred.push(row);
    if (preferred.length === 40) break;
  }
  const refs = [...preferred, ...repeated].slice(0, 40).map(({ t }) => ({
    id: t.id,
    name: t.name.slice(0, 200),
    date: t.date || null,
    done: !!t.done,
    taskType: canonicalType(t.taskType),
    session: t.session || undefined,
    project: t.project?.length ? t.project : undefined,
    priority: t.priority?.length ? t.priority : undefined,
    planTier: t.planTier || undefined,
  }));
  const focusRefs = [...focus].map((id) => refs.findIndex((t) => t.id === id) + 1).filter(Boolean);
  return {
    version: 2,
    today,
    selectedDate,
    refs,
    ...(focusRefs.length ? { focusRefs } : {}),
    byType,
    byProj,
    workload,
    projects: projects.length ? projects : Object.keys(byProj),
    stats: stats(saved, today, selectedDate),
  };
}
