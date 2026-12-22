import { notion, plainText, queryAll, respondError } from "../../lib/notion.js";

const MOOD_DB_ID = process.env.NOTION_MOOD_DB_ID || "5aaa712f4acc478b8d229bc78e0156bf";
const MOOD_LABELS = {
  1: "🥀 Nặng lòng",
  2: "😔 Mỏi mệt",
  3: "🕊️ Bình an",
  4: "😊 Vui tươi",
  5: "😇 Hân hoan",
};
const sorts = [{ timestamp: "last_edited_time", direction: "descending" }];

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  try {
    if (req.method === "GET") {
      const moods = {};
      const rows = await queryAll(MOOD_DB_ID, { sorts });
      for (const row of rows) {
        const day = plainText(row.properties.Day);
        const score = row.properties["Mood Score"]?.number;
        // Keep the latest mood even if duplicates span multiple pages.
        if (day && MOOD_LABELS[score] && moods[day] === undefined) moods[day] = score;
      }
      return res.status(200).json({ moods });
    }
    if (req.method !== "POST") return res.status(405).end();

    const { date, score } = req.body || {};
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)) ||
        new Date(date).toISOString().slice(0, 10) !== date ||
        !Number.isInteger(score) || !MOOD_LABELS[score]) {
      return res.status(400).json({ error: "Ngày hoặc mức tâm trạng không hợp lệ." });
    }

    const [keeper, ...duplicates] = await queryAll(MOOD_DB_ID, {
      filter: { property: "Day", title: { equals: date } }, sorts,
    });
    const properties = {
      Day: { title: [{ text: { content: date } }] },
      Date: { date: { start: date } },
      "Mood Score": { number: score },
      Mood: { select: { name: MOOD_LABELS[score] } },
    };
    if (keeper) {
      await notion(`/pages/${keeper.id}`, { method: "PATCH", body: { properties } });
    } else {
      await notion("/pages", { method: "POST", body: { parent: { database_id: MOOD_DB_ID }, properties } });
    }
    // Retire duplicates only after the canonical row was saved.
    await Promise.allSettled(duplicates.map(row =>
      notion(`/pages/${row.id}`, { method: "PATCH", body: { archived: true } })
    ));
    return res.status(200).json({ ok: true });
  } catch (error) {
    return respondError(res, error);
  }
}
