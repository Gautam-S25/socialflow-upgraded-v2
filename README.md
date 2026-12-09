# SocialFlow upgraded website

## Preserved
- Express server port: **3000** (unchanged)
- MySQL host: **localhost**; user: **root**; password: **empty string**; database: **social_media_automation** (unchanged from supplied server.js)
- Original endpoints: `GET /api/posts`, `GET /api/accounts` (unchanged SQL and JSON responses)
- Existing CORS allowlist, package dependencies and npm start script
- No database schema changes, INSERT, UPDATE or DELETE commands

## New
- Full responsive UI: overview, create-post preview, media library, post history, accounts, workflows
- Read-only endpoints: `/api/media`, `/api/workflows`, `/api/platforms`
- Serves frontend at http://localhost:3000 using Express static hosting
- No AWS/S3 option in the interface

## Install without disturbing your existing project
1. Make a complete backup of your current project directory first.
2. Extract this zip into a **separate** folder, not over your running project.
3. Open a terminal in the extracted folder.
4. Run `npm ci` (installs dependencies into this separate folder; do not copy node_modules from the old project).
5. **Stop your existing backend only when ready to test this copy**, because both use port 3000. Do not run both simultaneously.
6. Run `npm start` and visit http://localhost:3000.
7. Verify `http://localhost:3000/api/posts` and `http://localhost:3000/api/accounts` show the same data as before.
8. To roll back, stop this new server and restart your original server. Your original files/database remain untouched.

If your local MySQL password is not empty, set the `DB_PASSWORD` environment variable before running `npm start`. Do not commit credentials or `.env` files.

## Limitations
- File selection and caption preview are **local only**; no upload, scheduling or publishing endpoint is implemented. The interface makes no false claim that publishing occurred.
- The dashboard displays MySQL status fields as stored; a `Published` value is not proof that a social platform actually published a post.
- Older media records may still contain legacy storage URLs in MySQL. This upgrade deliberately does not rewrite historical database values.
- Database connectivity cannot be verified in this sandbox because your local MySQL server is on your own computer.
