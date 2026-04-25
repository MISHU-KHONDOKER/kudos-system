# Kudos System Specification

## Functional Requirements

### User Stories

1. As a logged‑in user, I can see a list of all colleagues (other users) in a dropdown.
2. As a user, I can write a short message of appreciation (max 500 characters).
3. As a user, I can submit the kudos, which is saved to the database and immediately appears in the public feed.
4. As a user, I can view a public feed on the main dashboard showing the 20 most recent kudos, ordered newest first.
5. As a user, I can see the giver’s name, the receiver’s name, the message, and the timestamp for each kudo.

**[NEW] 6. As an administrator, I can hide or delete inappropriate kudos messages from the public feed.**
   - **Hide:** The kudo remains in the database but is not shown to regular users. Admins can see hidden kudos in a moderation panel and can unhide if needed.
   - **Delete:** The kudo is permanently removed from the database.
   - **Reason tracking:** When hiding/deleting, the admin must provide a reason (e.g., “offensive language”, “spam”), which is stored for audit.

**[NEW] 7. As an administrator, I can view a list of kudos that have been flagged by users (optional reporting feature) or that contain suspicious keywords.**

### Acceptance Criteria

- **Authentication:** Only authenticated users can give kudos. Unauthenticated visitors can only view the feed (read‑only).
- **User selection:** The receiver dropdown must be populated with all active users except the current user.
- **Input validation:** Message cannot be empty or longer than 500 characters. No HTML or script tags allowed (sanitised on output).
- **Feed:** Show only kudos where `is_visible = true` for regular users. Admins see all kudos in the moderation panel.
- **Error handling:** Clear error messages when submission fails (e.g., network error, validation failure).
- **Responsive design:** Works on desktop and mobile (basic CSS grid/flexbox).

**[NEW] - Moderation edge cases:**
  - **Spam prevention:** Limit kudos per user to 10 per minute (rate limiting).
  - **Duplicate submissions:** Frontend disable submit button after click, backend check for identical message to same receiver within 5 seconds (optional).
  - **Inappropriate content:** Basic profanity filter (configurable) to warn or reject submissions; admin can override.
  - **Reporting:** Allow any user to report a kudo, which creates a moderation ticket (stretch goal, but documented).

## Technical Design

### Database Schema

**Table: `users`** (assumes existing authentication system)
- `id` (UUID or serial, primary key)
- `name` (string)
- `email` (string, unique)
- `role` (string, e.g., 'user', 'admin')

**Table: `kudos`**
- `id` (serial, primary key)
- `giver_id` (foreign key to `users.id`)
- `receiver_id` (foreign key to `users.id`)
- `message` (text, max 500 chars)
- `created_at` (timestamp with time zone, default now)

**[NEW] Moderation fields:**
- `is_visible` (boolean, default: true) – if false, the kudo is hidden from regular feed.
- `moderated_by` (foreign key to `users.id`, nullable) – admin who performed the action.
- `moderated_at` (timestamp, nullable) – when the moderation action occurred.
- `moderated_reason` (text, nullable) – reason given by admin (e.g., "offensive language").
- `moderation_action` (string, nullable) – either 'hide', 'unhide', or 'delete'.

**[NEW] Optional table for user‑reported kudos (stretch):**
- `reports` (id, kudo_id, reporter_id, reason, created_at, status) – if time permits.

### API Endpoints (REST)

| Method | Endpoint | Description | Authentication |
|--------|----------|-------------|----------------|
| GET | `/api/kudos` | Returns list of visible kudos (newest first, paginated) | Optional (read feed) |
| POST | `/api/kudos` | Creates a new kudo | Required |
| GET | `/api/users` | Returns list of all users (for dropdown) | Required |
| **[NEW]** PUT | `/api/kudos/{id}/hide` | Admin: sets `is_visible = false`, logs reason | Admin only |
| **[NEW]** PUT | `/api/kudos/{id}/unhide` | Admin: sets `is_visible = true` | Admin only |
| **[NEW]** DELETE | `/api/kudos/{id}` | Admin: permanently deletes a kudo (or soft‑delete via `deleted_at`) | Admin only |
| **[NEW]** GET | `/api/admin/kudos/hidden` | Admin: fetch all hidden kudos for review | Admin only |

### Frontend Components

- **`KudosFeed`** – displays list of visible kudos, handles pagination.
- **`KudosForm`** – dropdown selector, message textarea, submit button.
- **`Dashboard`** – main page containing both feed and form.
- **`AdminPanel`** – list of hidden kudos with options to unhide or delete, and a form to provide a reason.
- **[NEW] `ReportButton`** (optional) – allows users to flag inappropriate kudos.

### Security Considerations

- All API endpoints validate that the authenticated user exists.
- POST `/api/kudos` ensures `giver_id` matches the authenticated user (no impersonation).
- Input sanitisation: escape HTML on display, reject obviously malicious content (profanity filter optional).
- Admin endpoints check `role == 'admin'` via JWT or session.
- **[NEW] Audit trail:** All moderation actions are logged with admin ID, timestamp, and reason.

### Performance Considerations

- Database index on `created_at DESC` and `is_visible` for fast feed queries.
- Pagination: `LIMIT 20 OFFSET ...` (or cursor‑based).
- Cache feed for 5 seconds if high traffic (optional).

### Error Handling & Logging

- Structured logging (e.g., JSON logs) for all API errors, especially moderation actions.
- Client shows user‑friendly messages.
- Server returns appropriate HTTP status codes (400, 401, 403, 404, 500).

## Implementation Plan

### Task Breakdown

1. **Set up project structure** – backend (Node.js/Express or Python/FastAPI) and frontend (React or plain HTML/JS).
2. **Database migrations** – create tables `users` and `kudos` (including new moderation fields).
3. **Authentication middleware** – assume existing auth or implement simple JWT.
4. **API endpoints** – implement core endpoints: `GET /api/users`, `POST /api/kudos`, `GET /api/kudos`.
5. **[NEW] Moderation endpoints** – implement hide, unhide, delete, and list hidden.
6. **[NEW] Rate limiting** – add express-rate-limit or similar to prevent spam.
7. **Frontend components** – fetch users, submit form, display feed.
8. **[NEW] Admin dashboard** – separate view for moderators with list of hidden kudos.
9. **Pagination** – add "Load more" button.
10. **Testing** – unit tests for API, integration tests for database, moderation permissions.
11. **Deployment** – instructions for Docker or simple server.

### Dependencies
- Backend: Express.js + SQLite (for simplicity) or PostgreSQL.
- Frontend: React (or vanilla JS if lighter).
- Auth: JSON Web Tokens.
- **[NEW] Rate limiting:** `express-rate-limit` package.

### Testing Strategy
- Unit tests for each API endpoint (using Jest/Pytest).
- **[NEW] Permission tests:** Ensure regular users cannot call admin endpoints.
- Frontend tests for form validation (React Testing Library).
- Manual test for moderation flow: admin hides a kudo → it disappears from public feed → admin can unhide.

### Deployment Considerations
- Environment variables for database URL, JWT secret, admin list.
- Use a free service like Render, Vercel, or Railway.
- Provide a `README.md` with setup instructions.