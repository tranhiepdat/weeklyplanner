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

// Build the history once for the whole chart. The 28-day window follows
// the date, so a Monday or first of the month can still earn a star.
function calendar(tasks, start, end, today) {
  const dayNumber = (date) => stamp(date) / DAY;
  const from = dayNumber(start) - 28;
  const through = Math.min(dayNumber(today), dayNumber(end) + 6);
  let first = Infinity;
  const rows = new Map();
  for (const task of tasks) {
    if (!validDay(task.date)) continue;
    const key = dayNumber(task.date);
    if (key > through) continue;
    first = Math.min(first, key);
    if (key < from) continue;
    if (!rows.has(key)) rows.set(key, []);
    rows.get(key).push(task);
  }
  const byDay = new Map();
  for (const [key, items] of rows) byDay.set(key, analyzeDay(items));
  const empty = analyzeDay([]);
  const day = (date) => byDay.get(dayNumber(date)) ?? empty;
  const tracked = (date) => dayNumber(date) >= first && date <= today;
  function compare(date) {
    const key = dayNumber(date);
    const days = Math.max(0, Math.min(28, key - first));
    let previous = 0;
    for (let i = key - days; i < key; i++) previous += byDay.get(i)?.earned ?? 0;
    return { earned: day(date).earned, average: days ? previous / days : null, days };
  }
  // Only the very first date has no past to compare with. Use the opening
  // week through its last recorded date once there is another day on file.
  function baseline(date) {
    if (dayNumber(date) !== first) return compare(date).average;
    let sum = 0,
      days = 0;
    for (let i = 0; i < 7; i++) {
      const entry = byDay.get(first + i);
      if (entry) {
        sum += entry.earned;
        days = i + 1;
      }
    }
    return days > 1 ? sum / days : null;
  }
  return { day, tracked, compare, baseline };
}

export function compareDay(tasks, date) {
  return calendar(tasks, date, date, date).compare(date);
}

// Yearly buckets use a common denominator to keep fractional daily rates
// exact at the inclusive boundaries.
function earnsStar(score, baseline, unit = 1) {
  if (baseline == null || !unit) return false;
  const gain = score - baseline;
  return gain >= 50 * unit || (gain >= 20 * unit && (score >= 1.5 * baseline || score >= 300 * unit));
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
  const history = calendar(tasks, start, end, today);
  const result = { start, end, ...analyzeDay([]), buckets: [], days: 0, todayAward: null };
  result.comparison = history.compare(selectedDate);
  if (today >= start && today <= end) {
    const { earned, average } = history.compare(today);
    if (earnsStar(earned, average)) result.todayAward = earned;
  }
  let moodSum = 0,
    moodDays = 0;
  for (let date = start; date <= end; date = shiftDay(date, 1)) {
    const day = history.day(date);
    const count = history.tracked(date) ? 1 : 0;
    const mood = date <= today && moods[date] >= 1 && moods[date] <= 5 ? Number(moods[date]) : null;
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
    bucket.starred =
      period === "year"
        ? earnsStar(bucket.earned * result.days, result.earned * bucket.days, bucket.days * result.days)
        : bucket.earned > 0 && earnsStar(bucket.earned, history.baseline(bucket.date));
  }
  result.mood = moodDays ? moodSum / moodDays : null;
  result.average = result.days ? result.earned / result.days : null;
  return result;
}
