# Work reporter

Log one or more shifts on a workday, then send a Monday–Sunday report to your boss from your own Gmail account.

## Setup

You need Node.js 20 or newer, a [Neon](https://neon.tech) Postgres database, and a Google Cloud OAuth client.

1. Copy the environment file and fill it in:

```bash
cp .env.example .env
```

On Windows PowerShell: `Copy-Item .env.example .env`

2. In Neon, copy the **pooled** connection string into `DATABASE_URL` and the **direct** connection string into `DATABASE_URL_UNPOOLED`.

3. Create a Google Cloud OAuth client:

- Create a project and enable the **Gmail API**.
- Configure the OAuth consent screen as **External**, keep the app in **Testing**, and add your Google account as a test user.
- Create an OAuth client ID of type **Web application**.
- Add this authorized redirect URI: `http://localhost:5173/auth/callback/google`
- Put the client id and secret in `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET`.

Sign-in asks for permission to send mail as you (`gmail.send`) and for offline access, so a report can be sent later without another Google prompt. Because the app is unverified, only test users can sign in. Set `ALLOWED_GOOGLE_EMAIL` to your address if the app will be reachable by anyone else.

Generate `AUTH_SECRET` with a long random string, for example `openssl rand -base64 32`.

4. Create the tables and the Prisma client:

```bash
npx prisma migrate dev
```

That applies the initial migration in `prisma/migrations`. In an environment that should only apply existing migrations, use `npx prisma migrate deploy`.

## Run

```bash
npm run dev
```

Open `http://localhost:5173`. The production server is Express:

```bash
npm run build
npm run serve
```

Set `ORIGIN` and `AUTH_URL` to the public origin before serving a deployed build, and add that origin's `/auth/callback/google` path to the Google client.

## How shifts work

- **Start shift** records the current time. **End shift** closes it. Only one shift can be open.
- Add, edit, or delete finished shifts when a punch was missed. End must be after start, and shifts cannot overlap.
- A shift belongs to the week in which it started. Weeks run Monday 00:00 through Sunday in the timezone taken from your browser the first time you open the app.
- Sending is manual. The week page shows the email. It stays disabled until the boss email is saved, the week has finished shifts, and no open shift overlaps that week. The subject starts with the text saved in Settings, then the week dates. Sending again is allowed.
