# Portfolio Template (Cloudflare Pages + D1)

A customizable personal portfolio website with a built-in `/admin` editor, powered by **Cloudflare Pages**, **Pages Functions**, and **Cloudflare D1**.

All portfolio content is stored as JSON in D1, and uploaded media/documents (images, PDFs, DOC/DOCX) are stored in D1 and served from `/api/files/:id`.

## Features

- **Single-page portfolio** built with HTML, CSS, and Vite (`index.html`, `styles.css`, `script.js`)
- **Built-in `/admin` editor** gated by an `ADMIN_TOKEN` secret and HMAC-signed `HttpOnly` session cookies (`portfolio_admin_session`)
- **D1-backed content API** (`GET /api/portfolio` and `PUT /admin/api/portfolio`)
- **File uploads** (`POST /admin/api/upload`, `GET /api/files/:id`) supporting JPG, PNG, WebP, GIF, PDF, and DOC/DOCX up to **2 MB**
- **No hardcoded secrets or personal data** in the template

## Project Structure

```text
├── index.html                        # Main frontend entry
├── styles.css                        # Stylesheet
├── script.js                         # Frontend app + /admin editor logic
├── wrangler.toml                     # Cloudflare Pages & D1 binding config
├── schema.sql                        # D1 database schema (portfolio & files tables)
├── public/
│   └── images/                       # Optional static assets (e.g., portrait.webp)
└── functions/
    ├── _lib.js                       # Shared JSON response & Bearer auth helpers
    ├── admin.js                      # Rewrites GET /admin to / (no-store, private)
    ├── api/
    │   ├── portfolio.js              # GET /api/portfolio (reads from D1)
    │   └── files/
    │       └── [id].js               # GET /api/files/:id (streams uploaded files)
    └── admin/
        ├── _middleware.js            # Auth guard for /admin and /admin/api/*
        ├── login.js                  # POST/GET /admin/login (sets session cookie)
        ├── logout.js                 # POST /admin/logout (clears session cookie)
        └── api/
            ├── portfolio.js          # PUT /admin/api/portfolio (saves JSON to D1)
            └── upload.js             # POST /admin/api/upload (stores files in D1)
Setup & Deployment
1. Clone and install dependencies
Bash
git clone https://github.com/YOUR_USERNAME/YOUR_REPO.git
cd YOUR_REPO
npm install
2. Create a Cloudflare D1 database
Log in to Wrangler if you haven't already:
Bash
npx wrangler login
Create your D1 database:
Bash
npx wrangler d1 create portfolio_db
Copy the database_id printed by Wrangler and paste it into wrangler.toml:
Ini, TOML
[[d1_databases]]
binding = "DB"
database_name = "portfolio_db"
database_id = "your-d1-database-id"
3. Initialize the database schema
Run schema.sql once against your remote D1 database to create the portfolio and files tables:
Bash
npx wrangler d1 execute portfolio_db --remote --file=schema.sql
For local testing with Wrangler, run the same command with --local instead of --remote.
4. Set the ADMIN_TOKEN secret
Generate a strong random secret and store it in Cloudflare Pages (never commit it to Git):
•	Cloudflare Dashboard: Go to Workers & Pages → your project → Settings → Environment variables and add an encrypted secret named ADMIN_TOKEN.
•	Wrangler CLI:
Bash
npx wrangler pages secret put ADMIN_TOKEN
For local development, create a .dev.vars file in the project root (already ignored by .gitignore):
Code snippet
ADMIN_TOKEN=your-local-dev-secret
5. Build and deploy
Bash
npm run build
npx wrangler pages deploy dist
Editing Your Portfolio (/admin)
1.	Open [https://your-site.pages.dev/admin](https://your-site.pages.dev/admin).
2.	Enter your ADMIN_TOKEN to unlock the admin toolbar.
3.	Edit sections, add projects, or upload images/PDFs/DOCX files directly from the UI.
4.	Click Save to persist changes to D1 (PUT /admin/api/portfolio).
Heads up: Avoid clicking Reset in /admin after customizing your live site unless you want to overwrite your D1 data with the template defaults in script.js.
Verification
After deploying, confirm that unauthenticated write requests are blocked:
Bash
curl -i -X PUT https://your-site.pages.dev/admin/api/portfolio \
  -H "Content-Type: application/json" \
  -d '{}'
You should receive an HTTP 401 Unauthorized response.
Security & Git Hygiene
•	Keep .dev.vars, .wrangler/, node_modules/, dist/, and any database backups (*.sql dumps, portfolio-live-backup.json) out of Git.
•	Keep public/images/ limited to public, optimized images using simple lowercase filenames (e.g., portrait.webp, project-preview.webp).

