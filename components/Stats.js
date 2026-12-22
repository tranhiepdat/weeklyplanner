import { useMemo, useState } from "react";
import {
  ChartColumn,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  Heart,
  ChartNoAxesCombined,
  TrendingDown,
  MoveHorizontal,
  Star,
  TrendingUp,
} from "lucide-react";
import { categories, periodStats, shiftPeriod, TYPICAL_MIN_DAYS, TYPICAL_WINDOW } from "../lib/analytics.js";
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

const LEVELS = { below: "Thấp hơn bình thường", normal: "Bình thường", above: "Cao hơn bình thường" };
const rangeText = ({ low, high }) => number(low) + "–" + number(high);

function Comparison({ bucket, yearly, today }) {
  const { reference, score, level, activeDays, date } = bucket;
  const Icon =
    { below: TrendingDown, normal: MoveHorizontal, above: TrendingUp }[level] || ChartNoAxesCombined;
  const when = yearly
    ? "Tháng " + Number(date.slice(5, 7))
    : date === today
      ? "Hôm nay"
      : "Ngày " + shortDate(date);
  const label = yearly ? "tháng này" : "ngày này";
  const diff = score != null && reference?.average != null ? score - reference.average : null;
  return (
    <div className={styles.insight} data-level={level}>
      <Icon size={18} aria-hidden="true" />
      <div>
        {!reference ? (
          <strong>{yearly ? "Chưa tới tháng này" : "Chưa tới ngày này"}</strong>
        ) : !reference.range ? (
          <>
            <strong>Đang xác định mức bình thường</strong>
            <p>
              {reference.days}/{TYPICAL_MIN_DAYS} ngày có điểm trong {TYPICAL_WINDOW} ngày trước {label}.
            </p>
          </>
        ) : (
          <>
            <strong>
              <i className={styles.sample} aria-hidden="true" />
              Bình thường · {rangeText(reference.range)} điểm{yearly ? "/ngày" : ""}
            </strong>
            {score == null ? (
              <p>{when} chưa có việc hoàn thành.</p>
            ) : !level ? (
              <p>
                {when} mới có {activeDays}/{TYPICAL_MIN_DAYS} ngày có điểm để so sánh.
              </p>
            ) : (
              <p>
                {when}{" "}
                {diff === 0
                  ? "bằng"
                  : (diff > 0 ? "cao hơn " : "thấp hơn ") + number(Math.abs(diff)) + " điểm so với"}{" "}
                trung bình {number(reference.average)} điểm của {reference.days} ngày có điểm trước đó.
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function Chart({ stats, metric, period, selectedDate, onChoose, today, children }) {
  const [hover, setHover] = useState(null);
  const yearly = period === "year";
  const { buckets } = stats;
  const scores = metric === "score";
  const values = buckets.map((b) => b[metric]);
  const max =
    metric === "mood"
      ? 5
      : Math.max(0.1, ...values, ...(scores ? buckets.map((b) => b.reference?.range?.high ?? 0) : []));
  const average = scores ? stats.average : metric === "mood" ? stats.mood : null;
  const selected = buckets.findIndex((b) =>
    yearly ? selectedDate.startsWith(b.date.slice(0, 7)) : selectedDate === b.date,
  );
  const active = hover != null && buckets[hover] ? hover : selected;
  const empty = !values.some(Boolean);
  const hasRange = scores && buckets.some((b) => b.reference?.range);
  function label(index) {
    const bucket = buckets[index];
    const date = yearly ? `Tháng ${index + 1}` : shortDate(bucket.date);
    const value = values[index];
    if (metric === "mood") return `${date} · ${value ? number(value) + "/5" : "Chưa ghi tâm trạng"}`;
    if (metric === "done") return `${date} · ${value ? value + " việc đã xong" : "Chưa có việc đã xong"}`;
    if (value == null) return date + " · Chưa có điểm";
    return date + " · " + number(value) + (yearly ? " điểm/ngày · " + bucket.activeDays + " ngày" : " điểm");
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
        {!!average && !hasRange && !(scores && yearly) && (
          <div className={styles.mean} style={{ bottom: `${(100 * average) / max}%` }} />
        )}
        {buckets.map(({ date, starred, reference, level, average: calendarAverage }, i) => {
          const value = values[i];
          const range = scores && reference?.range;
          const above = scores && (range ? level === "above" : average != null && calendarAverage > average);
          const showStar = metric === "score" && starred;
          const tick = period === "week" ? WEEKDAYS[i] : yearly || i % 5 === 0 ? i + 1 : "";
          return (
            <button
              type="button"
              key={date}
              aria-pressed={selected === i}
              aria-label={
                label(i) +
                (showStar ? ", đạt sao" : above && !range ? ", trên trung bình" : "") +
                (scores && level ? ", " + LEVELS[level] + ", khoảng " + rangeText(range) + " điểm" : "")
              }
              tabIndex={i === selected ? 0 : -1}
              className={styles.column}
              data-active={i === active}
              data-high={above}
              data-level={(scores && level) || undefined}
              data-starred={showStar}
              onPointerEnter={(event) => {
                if (event.pointerType === "mouse") setHover(i);
              }}
              onFocus={() => setHover(i)}
              onBlur={() => setHover(null)}
              onClick={() => onChoose(date)}
              onKeyDown={(event) => focusColumn(event, i)}
            >
              {range && (
                <span
                  className={styles.band}
                  aria-hidden="true"
                  style={{
                    bottom: `${(100 * range.low) / max}%`,
                    height: `${(100 * (range.high - range.low)) / max}%`,
                  }}
                />
              )}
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
        {scores && buckets[active].level && (
          <span data-level={buckets[active].level}>{LEVELS[buckets[active].level]}</span>
        )}
        {scores && !buckets[active].level && buckets[active].starred && <span>Đạt sao</span>}
      </div>
      {children}
      {scores && <Comparison bucket={buckets[active]} yearly={yearly} today={today} />}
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
  const { todayAward } = stats;
  const value =
    metric === "score" ? stats.earned || null : metric === "done" ? stats.done || null : stats.mood;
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
            <small>Trung bình cả kỳ</small>
            <b>{number(stats.average || null)}</b> điểm/ngày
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
        today={today}
        onChoose={(date) => {
          onDate(date);
          if (period === "year") setPeriod("month");
        }}
      >
        <div className={styles.metrics} role="group" aria-label="Chỉ số">
          {Object.entries(METRICS).map(([key, [label, Icon]]) => (
            <button type="button" key={key} aria-pressed={metric === key} onClick={() => setMetric(key)}>
              <Icon size={14} strokeWidth={2.5} />
              {label}
            </button>
          ))}
        </div>
      </Chart>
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
              <dd>{stats.cats[key] || "–"}</dd>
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
            Trung bình cả kỳ tính cả ngày nghỉ từ ngày có việc đầu tiên đến hôm nay. Trong biểu đồ năm, mỗi
            cột là trung bình của những ngày có điểm trong tháng.
          </p>
          <p>
            Dải màu thể hiện mức bình thường của riêng bạn. Mỗi cột dùng các ngày có điểm trong{" "}
            {TYPICAL_WINDOW} ngày trước ngày hoặc tháng đó. Cần ít nhất {TYPICAL_MIN_DAYS} ngày có điểm để tạo
            dải. Cột tháng cũng cần {TYPICAL_MIN_DAYS} ngày có điểm để được xếp mức.
          </p>
          <p>
            Lấy điểm trung bình của những ngày ấy, cộng và trừ độ lệch tuyệt đối trung bình, ít nhất 5 điểm
            mỗi phía. Cột vượt dải có màu đậm. Khi chưa có dải, cột đậm chỉ mức cao hơn trung bình cả kỳ.
          </p>
          <p>
            Sao vàng dành cho điểm vượt dải, đạt ít nhất 150% trung bình hoặc 300 điểm và cao hơn trung bình
            ít nhất 20 điểm. Vượt dải và hơn trung bình từ 50 điểm cũng được sao. Khi chưa có dải, chỉ xét các
            mốc điểm này.
          </p>
          <p>
            Sao ngày dùng trung bình các ngày có điểm trong {TYPICAL_WINDOW} ngày trước. Riêng ngày đầu tiên,
            cần thêm ngày có điểm trong 7 ngày đầu và dùng trung bình các ngày có điểm trong tuần đó.
          </p>
          <p>
            Sao tháng so sánh trung bình cả tháng với cả năm, kể cả ngày nghỉ, và cần ít nhất hai ngày có điểm
            trong tháng. Sao cạnh điểm hôm nay vẫn tính riêng cho hôm nay.
          </p>
        </details>
      </div>
    </section>
  );
}
