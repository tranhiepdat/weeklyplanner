import test from "node:test";
import assert from "node:assert/strict";
import { compactChatContext } from "../lib/chat-context.js";
import { advance } from "../lib/catalog.js";

const today = "2026-10-01";
const old = "2024-10-01";
const busy = Array.from({ length: 65 }, (_, i) => ({
  id: String(i),
  name: "Việc hôm nay " + i,
  date: today,
}));
const lookup = (tasks, query, focusIds) =>
  compactChatContext([...busy, ...tasks], today, { query, focusIds });

test("partial Vietnamese titles and unique project words survive a crowded calendar", () => {
  const rows = [
    { id: "old", date: old, name: "Gửi bảng phân cảnh cho khách" },
    { id: "other", date: old, name: "Chỉnh màu", project: ["🍎 Mây Trắng"] },
    { id: "far", date: "2028-04-07", name: "Chốt bản dựng", project: ["AOV26"] },
  ];
  for (const [query, id] of [
    ["doi phan canh sang mai", "old"],
    ["Dời bảng, phân cảnh", "old"],
    ["gan nhan gap cho du an may trang", "other"],
    ["Tìm việc của aov26", "far"],
    ["doi ban dung sang mai", "far"],
  ]) {
    const { refs } = lookup(rows, query);
    assert.equal(refs[0].id, id);
    assert.equal(refs.length, 40);
  }
});

test("recent references use current data, preserve turn order and cannot displace a named target", () => {
  const rows = [
    { id: "a", date: old, name: "Xuất video", done: true },
    { id: "b", date: old, name: "Dựng cảnh" },
    { id: "c", date: old, name: "Duyệt TVC" },
    { id: "temp-123", date: today, name: "Đang lưu" },
  ];
  const focusIds = ["b", "a", "b", "temp-123", "deleted"];
  const { refs, focusRefs } = lookup(rows, "Ghim duyệt tvc", focusIds);
  assert.equal(refs[0].id, "c");
  assert.deepEqual(
    focusRefs.map((ref) => refs[ref - 1].id),
    ["b", "a"],
  );
  assert.equal(refs[focusRefs[1] - 1].done, true);
  const next = lookup(rows, "Sang mai nhé", ["a"]);
  assert.equal(next.refs[0].id, "a");
  assert.deepEqual(next.focusRefs, [1]);
  assert.equal(lookup(rows, "Sang mai nhé", ["temp-123", "deleted"]).focusRefs, undefined);
});

test("generic scheduling words and substrings do not pull old rows into the shortlist", () => {
  const rows = [
    { id: "a", date: old, name: "Mai" },
    { id: "b", date: old, name: "Gửi email", project: ["Mai"] },
    { id: "c", date: old, name: "Tập yoga buổi chiều" },
    { id: "d", date: old, name: "Bàn giao clip tuần này" },
    { id: "e", date: old, name: "Báo cáo", project: ["AOV260"] },
    { id: "f", date: old, name: "Chiều mai" },
  ];
  const { refs } = compactChatContext(rows, today, { query: "Dời AOV26 sang chiều mai" });
  assert.deepEqual(refs, []);
  assert.equal(lookup(rows, "Việc trong dự án Mai").refs[0].id, "b");
});

test("recurring historical matches leave room for other tasks and a distant focus", () => {
  const rows = Array.from({ length: 75 }, (_, i) => ({
    id: "history-" + i,
    name: "Đọc sách",
    done: true,
    date: advance(old, i),
  }));
  const { refs, focusRefs } = lookup(rows, "Dời đọc sách", ["history-70"]);
  assert.equal(refs.length, 40);
  assert.ok(refs.some((row) => row.date === today));
  assert.ok(refs.filter((row) => row.name === "Đọc sách").length >= 2);
  assert.equal(refs[focusRefs[0] - 1].id, "history-70");
  const specificDay = lookup(rows, "Đọc sách ngày " + rows[64].date);
  assert.equal(specificDay.refs[0].id, "history-64");
});
