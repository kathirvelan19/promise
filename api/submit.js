// Vercel serverless function: POST /api/submit
// Adds a new row to the sheet, or updates the row that has the same id (one entry per browser).
const { SHEET_NAME, getSpreadsheetId, createSheetsClient, withRetry } = require("./_sheets");

const OPEN_UNTIL = new Date("2027-01-01T00:00:00+05:30");
const HEADERS = ["id", "name", "promise", "message", "updated_at", "email"];
const ID_RE = /^[A-Za-z0-9_-]{8,64}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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
  const email = clean(body.email, 120);
  const promise = clean(body.promise, 2000);
  const message = clean(body.message, 1000);

  if (!ID_RE.test(id)) return res.status(400).json({ error: "Could not save. Reload the page and try again." });
  if (!name) return res.status(400).json({ error: "Add your name." });
  if (!email) return res.status(400).json({ error: "Add your email address." });
  if (!EMAIL_RE.test(email)) return res.status(400).json({ error: "Enter a valid email address." });
  if (!promise && !message) return res.status(400).json({ error: "Add a promise or a message." });

  try {
    const api = createSheetsClient("https://www.googleapis.com/auth/spreadsheets");
    const spreadsheetId = getSpreadsheetId();

    // Column A holds ids. Row 1 is the header; ensure A1:F1 includes "email".
    const sheetData = await withRetry(() =>
      api.spreadsheets.values.get({ spreadsheetId, range: `${SHEET_NAME}!A:F` })
    );
    const rows = sheetData.data.values || [];
    if (rows.length === 0) {
      await withRetry(() =>
        api.spreadsheets.values.update({
          spreadsheetId,
          range: `${SHEET_NAME}!A1:F1`,
          valueInputOption: "RAW",
          requestBody: { values: [HEADERS] },
        })
      );
    } else if ((rows[0] || [])[5] !== "email") {
      await withRetry(() =>
        api.spreadsheets.values.update({
          spreadsheetId,
          range: `${SHEET_NAME}!F1`,
          valueInputOption: "RAW",
          requestBody: { values: [["email"]] },
        })
      );
    }

    const found = rows.findIndex((r) => r[0] === id);
    const row = [id, name, promise, message, new Date().toISOString(), email];

    if (found > 0) {
      const rowNumber = found + 1;
      await withRetry(() =>
        api.spreadsheets.values.update({
          spreadsheetId,
          range: `${SHEET_NAME}!A${rowNumber}:F${rowNumber}`,
          valueInputOption: "RAW",
          requestBody: { values: [row] },
        })
      );
      return res.json({ ok: true, updated: true });
    }

    await withRetry(() =>
      api.spreadsheets.values.append({
        spreadsheetId,
        range: `${SHEET_NAME}!A:F`,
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
