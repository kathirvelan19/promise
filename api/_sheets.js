const dns = require("dns");
const { google } = require("googleapis");

// Prefer IPv4 on Windows networks where IPv6 DNS lookups intermittently fail.
try { dns.setDefaultResultOrder("ipv4first"); } catch (_) {}

const DEFAULT_SHEET_ID = "1G3_USKiJQmBvcI5R5JhxaK2s9LOfnF4fyvlP2X3Gqwg";
const SHEET_NAME = process.env.SHEET_NAME || "Sheet1";
const TRANSIENT_CODES = new Set(["ENOTFOUND", "EAI_AGAIN", "ECONNRESET", "ETIMEDOUT"]);

function getSpreadsheetId() {
  return process.env.SHEET_ID || DEFAULT_SHEET_ID;
}

/**
 * Retries a Google Sheets call once on transient DNS or socket errors.
 */
async function withRetry(fn) {
  try {
    return await fn();
  } catch (err) {
    const code = err && (err.code || (err.cause && err.cause.code));
    const msg = (err && err.message) || "";
    if (!TRANSIENT_CODES.has(code) && !msg.includes("ENOTFOUND") && !msg.includes("EAI_AGAIN")) {
      throw err;
    }
    await new Promise((r) => setTimeout(r, 400));
    return await fn();
  }
}

/**
 * Creates an authenticated Google Sheets v4 client from GOOGLE_SERVICE_ACCOUNT_JSON.
 */
function createSheetsClient(scope) {
  const raw = process.env.GOOGLE_SERVICE_ACCOUNT_JSON;
  if (!raw) throw new Error("GOOGLE_SERVICE_ACCOUNT_JSON is not set.");
  const credentials = JSON.parse(raw);
  if (credentials.private_key) {
    credentials.private_key = credentials.private_key.replace(/\\n/g, "\n");
  }
  const auth = new google.auth.GoogleAuth({ credentials, scopes: [scope] });
  return google.sheets({ version: "v4", auth });
}

module.exports = { SHEET_NAME, getSpreadsheetId, createSheetsClient, withRetry };
