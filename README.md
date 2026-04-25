# Kudos System – Internal Employee Appreciation

A full‑stack web application for giving and moderating "kudos" between colleagues.

## Features

- **Give Kudos:** Select a colleague, write a short message (max 500 chars).
- **Public Feed:** See the latest kudos (paginated).
- **Admin Moderation:** Hide/unhide or delete inappropriate kudos with reasons.
- **Authentication:** Simple JWT login (demo users provided).
- **Rate Limiting:** Prevents spam (10 kudos per minute per user).

## Tech Stack

- Backend: Node.js + Express + SQLite
- Frontend: HTML/CSS/JS (vanilla)
- Auth: JSON Web Tokens

## Setup & Run

1. Clone the repository.
2. Install dependencies:
   ```bash
   npm install