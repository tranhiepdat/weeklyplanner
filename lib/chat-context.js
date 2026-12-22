import { analyzeDay, compareDay, periodStats } from "./analytics.js";
import { advance, group, TASK_TYPES, typeIndex, weekOf } from "./catalog.js";

export const normalize = (value) =>
  value.normalize("NFD").toLowerCase().replace(/\p{M}/gu, "").replaceAll("đ", "d").trim();
const canonicalType = (type) => (typeIndex(type) === 1 ? TASK_TYPES[1] : type);
const round = (value) => (value == null ? null : Math.round(value * 10) / 10);

// Guard both ends of the request. Text-only questions and suggestions must
// remain read-only even if the model supplies an action alongside its answer.
export function readOnlyChat(message) {
  const text = normalize(message.replace(/dựng/giu, "render"));
  if (
    /\?|\b(dung|khong|chua) (can |muon |duoc |hay )?(luu|them|tao|doi|chinh sua|sua|chuyen|ghi|cap nhat|ap dung|thuc hien|sap xep|tick)\b/.test(
      text,
    )
  )
    return true;
  // A title such as “Tóm tắt báo cáo” following “Thêm việc” is a command.
  if (/^(them|tao) (viec|task|cong viec|du an|project) /.test(text)) return false;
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

// Send small statistics and the best matching references. The complete task
// database, mood history and IDs beyond this shortlist stay on the device.
export function compactChatContext(tasks, today, { selectedDate = today, projects = [], query = "" } = {}) {
  const saved = tasks.filter((t) => t?.name && t.id && !t.id.startsWith("temp-"));
  const byType = Object.create(null),
    byProj = Object.create(null);
  const selectedWeek = weekOf(selectedDate);
  const recent = advance(today, -7);
  const workload = Object.create(null);
  for (const date of [...selectedWeek, ...Array.from({ length: 14 }, (_, i) => advance(today, i))]) {
    workload[date] = Object.create(null);
  }
  const prompt = normalize(query);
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
    const name = normalize(t.name);
    const matches = name.length > 1 && prompt.includes(name);
    const sameDay = t.date === selectedDate || t.date === today;
    if (!load && !matches && t.date && !(t.date >= recent && t.date < today)) continue;
    const rank =
      (matches ? 100 : 0) +
      (sameDay ? 30 : selectedWeek.includes(t.date) ? 15 : 0) +
      (t.done ? 0 : 10) -
      group(t, "priority");
    candidates.push({ rank, t });
  }
  const refs = candidates
    .sort((a, b) => b.rank - a.rank)
    .slice(0, 40)
    .map(({ t }) => ({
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
  return {
    version: 2,
    today,
    selectedDate,
    refs,
    byType,
    byProj,
    workload,
    projects: projects.length ? projects : Object.keys(byProj),
    stats: stats(saved, today, selectedDate),
  };
}
