# Rewind

A personal time tracker: log what you did, then see where your days, weeks, months and years went.

Next.js · MongoDB · Tailwind CSS · NextAuth (Google) · Gemini · Vercel

## Run it

```bash
npm install
cp .env.example .env.local   # then fill it in
npm run dev
```

`npm test` checks the date, sleep, statistics and spreadsheet logic.

## Environment variables

| Name | Needed | Where to get it |
| --- | --- | --- |
| `NEXTAUTH_SECRET` | yes | `openssl rand -base64 32` |
| `NEXTAUTH_URL` | locally | `http://localhost:3000`; leave it out on Vercel |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | yes | [Google Cloud](https://console.cloud.google.com/apis/credentials) → OAuth client ID → Web application |
| `MONGODB_URI` | yes | [MongoDB Atlas](https://cloud.mongodb.com) → Connect → Drivers |
| `GEMINI_API_KEY` | no | [Google AI Studio](https://aistudio.google.com/apikey), free. Without it, names are only trimmed and capitalised |
| `ALLOWED_EMAILS` | no | Comma-separated accounts that may sign in. Empty means anyone |
| `GEMINI_MODEL` | no | Defaults to `gemini-3.5-flash-lite` |

Add these authorised redirect URIs to the Google OAuth client:

- `http://localhost:3000/api/auth/callback/google`
- `https://YOUR-DOMAIN/api/auth/callback/google`

On Vercel, import the repository and add the variables. In Atlas, allow access from `0.0.0.0/0`, since Vercel has no fixed addresses.

## Good to know

- **Times** are stored as the wall-clock time you entered, so a day means your day wherever the server is.
- **Sleep** belongs to the morning you woke up, whether you went to bed before or after midnight. Day statistics still split it at midnight.
- **Google Sheets** are read from a link shared as "Anyone with the link". Column names can be English or Vietnamese; the AI is asked when they are not recognised. Syncing again adds new rows, drops removed ones and keeps anything you edited in Rewind.
- **Privacy**: on Gemini's free tier, Google may use the event names it receives to improve its products.
