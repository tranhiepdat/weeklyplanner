import { useMemo, useState } from "react";
import {
  ChartColumn,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  Heart,
  Sparkles,
  Star,
  TrendingUp,
} from "lucide-react";
import { categories, periodStats, shiftPeriod } from "../lib/analytics.js";
import styles from "./Stats.module.css";

const PERIODS = { week: "Tuần", month: "Tháng", year: "Năm" };
const METRICS = { score: ["Điểm", ChartColumn], done: ["Đã xong", CircleCheck], mood: ["Tâm trạng", Heart] };
const WEEKDAYS = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
const fmt = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 });
const number = (n) => (n == null ? "–" : n > 0 && n < 0.05 ? "<0,1" : fmt.format(n));
const shortDate = (date) => date.slice(5).split("-").reverse().join("/");

function rangeLabel(stats, period) {
  const [year, month] = stats.start.split("-");
  if (period === "year") return year;
  if (period === "month") return `Tháng ${Number(month)}, ${year}`;
  return `${shortDate(stats.start)} – ${shortDate(stats.end)}, ${stats.end.slice(0, 4)}`;
}

function Comparison({ comparison, date, today }) {
  const { earned, average, days } = comparison;
  const label = date === today ? "Hôm nay" : "Ngày " + shortDate(date);
  if (date > today) return <span>Chưa tới ngày này.</span>;
  if (average == null)
    return <span>{earned ? `${label} bạn đạt ${earned} điểm.` : "Hoàn thành một việc để nhận điểm."}</span>;
  if (average === earned)
    return (
      <span>
        {label} bạn đạt mức trung bình của {days} ngày trước.
      </span>
    );
  const higher = earned > average;
  return (
    <span>
      {label} bạn đạt <strong>{earned} điểm</strong>, {higher ? "cao" : "thấp"} hơn{" "}
      {number(Math.abs(earned - average))} điểm so với trung bình {days} ngày trước.
    </span>
  );
}

function Chart({ stats, metric, period, selectedDate, onChoose }) {
  const [hover, setHover] = useState(null);
  const yearly = period === "year";
  const { buckets } = stats;
  const values = buckets.map((b) => (metric === "score" ? b.average : b[metric]));
  const max = metric === "mood" ? 5 : Math.max(0.1, ...values);
  const average = metric === "score" ? stats.average : metric === "mood" ? stats.mood : null;
  const selected = buckets.findIndex((b) =>
    yearly ? selectedDate.startsWith(b.date.slice(0, 7)) : selectedDate === b.date,
  );
  const active = hover != null && buckets[hover] ? hover : selected;
  const empty = !values.some(Boolean);
  function label(index) {
    const bucket = buckets[index];
    const date = yearly ? `Tháng ${index + 1}` : shortDate(bucket.date);
    const value = values[index];
    if (metric === "mood") return `${date} · ${value ? number(value) + "/5" : "Chưa ghi tâm trạng"}`;
    if (metric === "done") return `${date} · ${value ? value + " việc đã xong" : "Chưa có việc đã xong"}`;
    return `${date} · ${value == null ? "Chưa có điểm" : number(value) + (yearly ? " điểm/ngày" : " điểm")}`;
  }
  function focusColumn(event, index) {
    const move = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: buckets.length - 1 };
    if (!Object.hasOwn(move, event.key)) return;
    event.preventDefault();
    const next = Math.max(0, Math.min(move[event.key], buckets.length - 1));
    event.currentTarget.parentElement.querySelectorAll("button")[next].focus();
  }
  // Let fingers scrub narrow month columns. Native vertical scrolling
  // cancels the gesture without selecting a new date.
  function scrub(event) {
    const { left, width } = event.currentTarget.getBoundingClientRect();
    return Math.min(
      buckets.length - 1,
      Math.max(0, Math.floor(((event.clientX - left) / width) * buckets.length)),
    );
  }
  return (
    <>
      <div
        className={styles.chart}
        role="group"
        aria-label={METRICS[metric][0]}
        data-period={period}
        onPointerLeave={() => setHover(null)}
        onPointerCancel={() => setHover(null)}
        onPointerDown={(event) => {
          if (event.pointerType === "touch") {
            event.currentTarget.setPointerCapture(event.pointerId);
            setHover(scrub(event));
          }
        }}
        onPointerMove={(event) => {
          if (event.pointerType === "touch") setHover(scrub(event));
        }}
        onPointerUp={(event) => {
          if (event.pointerType === "touch") {
            setHover(null);
            onChoose(buckets[scrub(event)].date);
          }
        }}
      >
        {!!average && <div className={styles.mean} style={{ bottom: `${(100 * average) / max}%` }} />}
        {buckets.map(({ date, starred }, i) => {
          const value = values[i];
          const above = metric === "score" && average != null && value > average;
          const showStar = metric === "score" && starred;
          const tick = period === "week" ? WEEKDAYS[i] : yearly || i % 5 === 0 ? i + 1 : "";
          return (
            <button
              type="button"
              key={date}
              aria-pressed={selected === i}
              aria-label={label(i) + (showStar ? ", đạt sao" : above ? ", trên trung bình" : "")}
              tabIndex={i === selected ? 0 : -1}
              className={styles.column}
              data-active={i === active}
              data-high={above}
              data-starred={showStar}
              onPointerEnter={(event) => {
                if (event.pointerType === "mouse") setHover(i);
              }}
              onFocus={() => setHover(i)}
              onBlur={() => setHover(null)}
              onClick={() => onChoose(date)}
              onKeyDown={(event) => focusColumn(event, i)}
            >
              {!!value && (
                <span
                  className={styles.bar}
                  style={{ height: `${(100 * value) / max}%`, "--i": i }}
                  aria-hidden="true"
                >
                  {period === "week" && <b>{number(value)}</b>}
                  {showStar && (
                    <Star
                      size={11}
                      fill="#ffdd59"
                      stroke="#995514"
                      strokeWidth={2.5}
                      className={value / max < 0.16 ? styles.marker : undefined}
                    />
                  )}
                </span>
              )}
              <span className={styles.tick} aria-hidden="true">
                {tick}
              </span>
            </button>
          );
        })}
        {empty && (
          <span className={styles.empty}>
            {metric === "mood" ? "Chưa ghi tâm trạng" : "Chưa có việc hoàn thành"}
          </span>
        )}
      </div>
      <div className={styles.caption}>
        <strong>{label(active)}</strong>
        {metric === "score" && (buckets[active].starred || values[active] > average) && (
          <span>{buckets[active].starred ? "Đạt sao" : "Trên trung bình"}</span>
        )}
      </div>
    </>
  );
}

export default function Stats({ tasks, moods, today, selectedDate, onDate }) {
  const [period, setPeriod] = useState("week");
  const [metric, setMetric] = useState("score");
  const stats = useMemo(
    () => periodStats(tasks, selectedDate, period, today, moods),
    [tasks, selectedDate, period, today, moods],
  );
  const { comparison, todayAward } = stats;
  const value = metric === "score" ? stats.earned : metric === "done" ? stats.done || null : stats.mood;
  const unit = metric === "score" ? "điểm" : metric === "done" ? "việc" : "/ 5";
  function navigate(delta) {
    const date = shiftPeriod(selectedDate, period, delta);
    onDate(date > today && delta > 0 ? today : date);
  }
  return (
    <section className={styles.panel} aria-label="Năng suất">
      <header className={styles.heading}>
        <h2>Năng suất</h2>
        <div className={styles.periods} role="group" aria-label="Khoảng thời gian">
          {Object.entries(PERIODS).map(([key, name]) => (
            <button type="button" key={key} aria-pressed={key === period} onClick={() => setPeriod(key)}>
              {name}
            </button>
          ))}
        </div>
      </header>
      <div className={styles.range}>
        <button type="button" aria-label={PERIODS[period] + " trước"} onClick={() => navigate(-1)}>
          <ChevronLeft size={17} />
        </button>
        <button type="button" aria-label="Về hôm nay" title="Về hôm nay" onClick={() => onDate(today)}>
          {rangeLabel(stats, period)}
        </button>
        <button
          type="button"
          aria-label={PERIODS[period] + " sau"}
          onClick={() => navigate(1)}
          disabled={stats.end >= today}
        >
          <ChevronRight size={17} />
        </button>
      </div>
      <div className={styles.summary} aria-live="polite">
        <div>
          <strong>{number(value)}</strong> {unit}
          {metric === "score" && todayAward != null && (
            <div className={styles.todayAward}>
              <Star size={17} fill="#ffcf33" stroke="#995514" role="img" aria-label="Đạt sao" />
              Hôm nay · {number(todayAward)} điểm
            </div>
          )}
        </div>
        {metric === "score" && (
          <span>
            <small>Trung bình</small>
            <b>{number(stats.average)}</b> điểm/ngày
          </span>
        )}
        {metric === "done" && <span>Đã hoàn thành</span>}
        {metric === "mood" && <span>Trung bình tâm trạng</span>}
      </div>
      <Chart
        key={period + metric + stats.start}
        stats={stats}
        period={period}
        metric={metric}
        selectedDate={selectedDate}
        onChoose={(date) => {
          onDate(date);
          if (period === "year") setPeriod("month");
        }}
      />
      <div className={styles.metrics} role="group" aria-label="Chỉ số">
        {Object.entries(METRICS).map(([key, [label, Icon]]) => (
          <button type="button" key={key} aria-pressed={metric === key} onClick={() => setMetric(key)}>
            <Icon size={14} strokeWidth={2.5} />
            {label}
          </button>
        ))}
      </div>
      {metric === "score" && (
        <div className={styles.insight}>
          {comparison.average != null && comparison.earned > comparison.average ? (
            <TrendingUp size={18} />
          ) : (
            <Sparkles size={17} />
          )}
          <Comparison comparison={comparison} date={selectedDate} today={today} />
        </div>
      )}
      <div className={styles.breakdown}>
        <h3>Điểm theo nhóm</h3>
        {!!stats.earned && (
          <div className={styles.strip} aria-hidden="true">
            {Object.entries(stats.cats).map(
              ([key, value]) =>
                value > 0 && <span key={key} style={{ flex: value, background: `var(--${key})` }} />,
            )}
          </div>
        )}
        <dl>
          {Object.entries(categories).map(([key, label]) => (
            <div key={key}>
              <dt>
                <i style={{ background: `var(--${key})` }} />
                {label}
              </dt>
              <dd>{stats.cats[key]}</dd>
            </div>
          ))}
        </dl>
        <details>
          <summary>Cách tính điểm</summary>
          <p>
            Điểm tính theo ngày lên lịch của việc đã xong. Công việc, Part-time và Gia đình được 8 điểm, Sức
            khỏe 7, Việc nhà hoặc chưa phân loại 6, Giải trí và Du lịch 5.
          </p>
          <p>Việc quan trọng được cộng 8 điểm, việc khẩn được cộng 5 điểm. Nếu có cả hai, chỉ cộng 8 điểm.</p>
          <p>
            Trung bình tính cả ngày nghỉ từ ngày có việc đầu tiên đến hôm nay. Cột năm thể hiện điểm trung
            bình mỗi ngày trong tháng.
          </p>
          <p>
            Cột đậm hơn khi điểm vượt trung bình kỳ đang xem. Sao vàng so với trung bình tối đa 28 ngày trước
            đó. Ngày đầu tiên dùng tuần đầu khi đã có thêm một ngày ghi nhận.
          </p>
          <p>
            Bạn nhận sao khi đạt ít nhất 150% mức trung bình hoặc đạt từ 300 điểm, đồng thời cao hơn trung
            bình ít nhất 20 điểm. Vượt trung bình từ 50 điểm cũng nhận sao.
          </p>
          <p>
            Ở biểu đồ năm, sao trên cột so sánh điểm mỗi ngày của tháng với trung bình mỗi ngày của năm. Sao
            cạnh điểm hôm nay vẫn tính riêng cho hôm nay.
          </p>
        </details>
      </div>
    </section>
  );
}
