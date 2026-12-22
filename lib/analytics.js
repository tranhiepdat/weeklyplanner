import { advance as shiftDay, dayIndex, flags, TYPES, typeIndex } from "./catalog.js";

// Due Date represents a local calendar day, not an instant. Using UTC only
// for the arithmetic keeps adjacent calendar dates 1 day apart across DST.
const DAY = 86400000;
const stamp = (date) => Date.parse(date + "T00:00:00Z");
const iso = (ms) => new Date(ms).toISOString().slice(0, 10);
const validDay = (date) =>
  /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(stamp(date)) && iso(stamp(date)) === date;

export const categories = {
  work: "Công việc",
  parttime: "Part-time",
  health: "Sức khỏe",
  chore: "Việc nhà",
  care: "Chăm sóc",
};

const base = { work: 8, parttime: 8, health: 7, chore: 6, family: 8, entertainment: 5, vacation: 5 };
function scoreTask(task) {
  const type = TYPES[typeIndex(task.taskType)];
  const { urgent, important } = flags(task);
  const score = (base[type] ?? 6) + (important ? 8 : urgent ? 5 : 0);
  return { key: categories[type] ? type : "care", score };
}

export function taskBaseScore(task) {
  return scoreTask(task).score;
}

export function analyzeDay(tasks) {
  const cats = Object.fromEntries(Object.keys(categories).map((key) => [key, 0]));
  let earned = 0,
    done = 0;
  for (const task of tasks) {
    if (!task.done) continue;
    const { key, score } = scoreTask(task);
    earned += score;
    cats[key] += score;
    done++;
  }
  return { earned, done, total: tasks.length, cats };
}

// A rest day counts after tracking starts. Never assume the user was
// tracking before the first dated task, or compare against the day itself.
export function compareDay(tasks, date) {
  const cutoff = shiftDay(date, -28);
  let first = date,
    previous = 0,
    earned = 0;
  for (const task of tasks) {
    if (!validDay(task.date) || task.date > date) continue;
    if (task.date < first) first = task.date;
    if (!task.done || task.date < cutoff) continue;
    if (task.date === date) earned += taskBaseScore(task);
    else previous += taskBaseScore(task);
  }
  const days = Math.min(28, (stamp(date) - stamp(first)) / DAY);
  return { earned, average: days ? previous / days : null, days };
}

export function shiftPeriod(date, period, offset) {
  if (period === "week") return shiftDay(date, 7 * offset);
  const [y, m, d] = date.split("-").map(Number);
  const month = m - 1 + (period === "year" ? 12 : 1) * offset;
  const last = new Date(Date.UTC(y, month + 1, 0)).getUTCDate();
  return iso(Date.UTC(y, month, Math.min(d, last)));
}

function periodStart(date, period) {
  if (period === "year") return date.slice(0, 4) + "-01-01";
  if (period === "month") return date.slice(0, 7) + "-01";
  return shiftDay(date, -dayIndex(date));
}

export function periodStats(tasks, selectedDate, period, today, moods = {}) {
  const start = periodStart(selectedDate, period);
  const end = shiftDay(shiftPeriod(start, period, 1), -1);
  const byDay = new Map();
  let first;
  for (const task of tasks) {
    if (!validDay(task.date) || task.date > today) continue;
    if (!first || task.date < first) first = task.date;
    if (task.date < start || task.date > end) continue;
    if (!byDay.has(task.date)) byDay.set(task.date, []);
    byDay.get(task.date).push(task);
  }
  const result = { start, end, ...analyzeDay([]), buckets: [], days: 0 };
  let moodSum = 0,
    moodDays = 0;
  for (let date = start; date <= end; date = shiftDay(date, 1)) {
    const day = analyzeDay(byDay.get(date) || []);
    const current = date <= today;
    const count = current && first && date >= first ? 1 : 0;
    const mood = current && moods[date] >= 1 && moods[date] <= 5 ? Number(moods[date]) : null;
    // The yearly chart groups by month. Average monthly scores by tracked
    // days, not month length, so e.g. partial March and February compare fairly.
    if (period !== "year" || date.endsWith("-01")) {
      result.buckets.push({ date, days: 0, earned: 0, done: 0, moodSum: 0, moodDays: 0 });
    }
    const bucket = result.buckets.at(-1);
    bucket.days += count;
    bucket.earned += day.earned;
    bucket.done += day.done;
    if (mood) {
      bucket.moodSum += mood;
      bucket.moodDays++;
      moodSum += mood;
      moodDays++;
    }
    result.days += count;
    result.earned += day.earned;
    result.total += day.total;
    result.done += day.done;
    for (const key in day.cats) result.cats[key] += day.cats[key];
  }
  for (const bucket of result.buckets) {
    bucket.average = bucket.days ? bucket.earned / bucket.days : null;
    bucket.mood = bucket.moodDays ? bucket.moodSum / bucket.moodDays : null;
    // Compare daily rates over a common denominator so fractional monthly
    // averages exactly on either threshold still earn a star.
    const score = bucket.earned * result.days;
    const baseline = result.earned * bucket.days;
    bucket.starred =
      bucket.days > 0 && score >= 1.5 * baseline && score - baseline >= 20 * bucket.days * result.days;
  }
  result.mood = moodDays ? moodSum / moodDays : null;
  result.average = result.days ? result.earned / result.days : null;
  return result;
}
