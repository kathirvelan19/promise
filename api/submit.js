// Vercel serverless function: POST /api/submit
// Adds a new row to the sheet, or updates the row that has the same id (one entry per browser).
const { SHEET_NAME, getSpreadsheetId, createSheetsClient, withRetry } = require("./_sheets");

const OPEN_UNTIL = new Date("2026-12-07T00:00:00+05:30");
const HEADERS = ["id", "name", "promise", "message", "updated_at"];
const ID_RE = /^[A-Za-z0-9_-]{8,64}$/;

function clean(v, max) {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}

function parseBody(req) {
  if (!req.body) return {};
  if (typeof req.body === "string") {
    try { return JSON.parse(req.body); } catch (_) { return {}; }
  }
  return req.body;
}

module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only." });
  if (Date.now() >= OPEN_UNTIL.getTime()) {
    return res.status(403).json({ error: "Entries are closed." });
  }

  const body = parseBody(req);
  const id = typeof body.id === "string" ? body.id : "";
  const name = clean(body.name, 80);
  const promise = clean(body.promise, 2000);
  const message = clean(body.message, 1000);

  if (!ID_RE.test(id)) return res.status(400).json({ error: "Could not save. Reload the page and try again." });
  if (!name) return res.status(400).json({ error: "Add your name." });
  if (!promise && !message) return res.status(400).json({ error: "Add a promise or a message." });

  try {
    const api = createSheetsClient("https://www.googleapis.com/auth/spreadsheets");
    const spreadsheetId = getSpreadsheetId();

    // Column A holds ids. Row 1 is the header; initialize it if the sheet is blank.
    const col = await withRetry(() =>
      api.spreadsheets.values.get({ spreadsheetId, range: `${SHEET_NAME}!A:A` })
    );
    const rows = col.data.values || [];
    if (rows.length === 0) {
      await withRetry(() =>
        api.spreadsheets.values.update({
          spreadsheetId,
          range: `${SHEET_NAME}!A1:E1`,
          valueInputOption: "RAW",
          requestBody: { values: [HEADERS] },
        })
      );
    }

    const found = rows.findIndex((r) => r[0] === id);
    const row = [id, name, promise, message, new Date().toISOString()];

    if (found > 0) {
      const rowNumber = found + 1;
      await withRetry(() =>
        api.spreadsheets.values.update({
          spreadsheetId,
          range: `${SHEET_NAME}!A${rowNumber}:E${rowNumber}`,
          valueInputOption: "RAW",
          requestBody: { values: [row] },
        })
      );
      return res.json({ ok: true, updated: true });
    }

    await withRetry(() =>
      api.spreadsheets.values.append({
        spreadsheetId,
        range: `${SHEET_NAME}!A:E`,
        valueInputOption: "RAW",
        insertDataOption: "INSERT_ROWS",
        requestBody: { values: [row] },
      })
    );
    return res.json({ ok: true, updated: false });
  } catch (err) {
    console.error("submit failed:", err && err.message);
    return res.status(500).json({ error: "Could not save. Try again." });
  }
};
