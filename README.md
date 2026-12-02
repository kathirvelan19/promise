# Promise Wall: setup and deploy

Entries are saved to the Google Sheet "PROMISE" (tab "Sheet1"):

| Column | Meaning |
|---|---|
| A: id | One per browser. Saving again updates the same row. |
| B: name | |
| C: promise | |
| D: message | "One thing I want to tell myself" |
| E: updated_at | ISO time of the last save |
| F: email | Email address (kept private) |

Row 1 is the header. Do not delete it.

Dates (India time): entries stay open through 31 December 2026. The wall opens on 31 December 2027. Both the page and the server check these.

## 1. Google service account (once)

1. Go to https://console.cloud.google.com and create a project.
2. Enable the **Google Sheets API** for that project.
3. IAM & Admin → Service Accounts → **Create service account**. Name it `promise-wall`. No roles are needed.
4. Open the new account → **Keys** → Add key → **Create new key** → JSON. A file downloads.
5. Copy the account's email (it looks like `promise-wall@<project>.iam.gserviceaccount.com`).
6. Open the sheet → **Share** → paste that email → give it **Editor** access.

## 2. Vercel

1. Put this folder in a Git repository (or use `vercel` CLI), then import it at https://vercel.com/new. Framework preset: **Other**. Leave build settings empty.
2. Project → Settings → Environment Variables, add both for Production:
   - `SHEET_ID` = `1G3_USKiJQmBvcI5R5JhxaK2s9LOfnF4fyvlP2X3Gqwg`
   - `GOOGLE_SERVICE_ACCOUNT_JSON` = the entire contents of the downloaded JSON file, pasted as one line.
3. Deploy. Vercel installs `googleapis` from `package.json` and serves `public/index.html` at the root.

## 3. Test

- Before 1 Jan 2027: submit an entry. A new row should appear in the sheet. Submit again from the same browser: the row should update, not duplicate.
- To check the wall, you need the date to be on or after 31 Dec 2027, or temporarily change `REVEAL_AT` in `api/entries.js` and `public/index.html`.

## Notes

- The id lives in each visitor's browser. Using a different browser or device creates a new row.
- Anyone with the page link can submit. Add rate limiting or a password if spam becomes a problem.
- Anyone with the sheet link can read it. The sheet is set to "anyone with the link can view", so the entries are visible there before 2027. Change that sharing setting if you want them private.
- Google AdSense authorization lives in `public/ads.txt` (served at `/ads.txt`). Update the `pub-...` publisher ID in `public/ads.txt` if your AdSense account changes.
