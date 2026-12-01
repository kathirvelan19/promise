// Vercel serverless function: GET /api/entries
// Returns the wall only from 31 December 2027 (IST). Ids and emails are never returned.
const { SHEET_NAME, getSpreadsheetId, createSheetsClient, withRetry } = require("./_sheets");

const REVEAL_AT = new Date("2027-12-31T00:00:00+05:30");

module.exports = async (req, res) => {
  if (req.method !== "GET") return res.status(405).json({ error: "GET only." });
  if (Date.now() < REVEAL_AT.getTime()) {
    return res.status(403).json({ error: "The wall opens on 31 December 2027." });
  }

  try {
    const api = createSheetsClient("https://www.googleapis.com/auth/spreadsheets.readonly");
    const got = await withRetry(() =>
      api.spreadsheets.values.get({
        spreadsheetId: getSpreadsheetId(),
        range: `${SHEET_NAME}!A:E`,
      })
    );

    const [, ...rows] = got.data.values || [];
    const entries = rows
      .map((r) => ({
        name: r[1] || "",
        promise: r[2] || "",
        message: r[3] || "",
        updatedAt: r[4] || "",
      }))
      .filter((e) => e.name)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

    res.setHeader("Cache-Control", "no-store");
    return res.json({ entries });
  } catch (err) {
    console.error("entries failed:", err && err.message);
    return res.status(500).json({ error: "Could not load the wall. Try again later." });
  }
};
