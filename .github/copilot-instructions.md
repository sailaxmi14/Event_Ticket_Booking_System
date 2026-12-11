# Project Instructions

## Assessment scope

Build the Incubyte Event Ticket Booking System using JavaScript, React, Vite,
Express, MongoDB, and Mongoose. Keep it a simple modular monolith; do not add
features outside the assessment.

The application has Customer and Admin roles. Required API endpoints:

- `POST /api/auth/register`
- `POST /api/auth/login`
- `POST /api/events`
- `GET /api/events`
- `GET /api/events/search`
- `PUT /api/events/:id`
- `DELETE /api/events/:id`
- `POST /api/events/:id/book`
- `POST /api/events/:id/add-seats`
- `GET /api/bookings/me`
- `POST /api/bookings/:id/cancel`

Both event listing and event search require authentication. Public registration
creates Customer accounts only. Create the initial Admin through a secure
database seeding script using environment variables; never accept an Admin role
from public registration.

`GET /api/events` lists upcoming events. Search supports name, venue, category,
date range, and price range. Name and venue searches use case-insensitive partial
matching; combine supplied filters with AND conditions.

## Business rules

- Events have a unique ID, event code, name, venue, category, UTC date/time,
  ticket price in INR, and available seat count.
- Normalize event codes to uppercase and enforce uniqueness with a database
  unique index. Reject duplicates on creation and updates.
- Name and venue search must be case-insensitive partial matching. Apply multiple
  supplied search filters together using AND conditions.
- General event updates must not overwrite available seats. Inventory changes
  use booking, cancellation, and the dedicated add-seats operation.
- Ticket counts and added seats must be positive whole numbers. Reject invalid
  bookings without changing availability, and never book more seats than remain.
- Do not allow booking an event that has already started.
- A booking records its user, event, ticket quantity, unit price and total price
  in INR at booking time, booking date/time, and status. Later event price
  updates must not change existing booking prices.
- Customers may create multiple bookings for the same event.
- Only the booking owner may cancel, only before the event starts, and only once.
  Cancellation is complete (not partial), restores the booked seats, and leaves
  the cancelled booking visible in the customer's history.
- Do not delete an event if any booking history exists, including cancelled
  bookings.
- Use accurate monetary calculations.
- The frontend disables booking for sold-out or started events and only shows
  cancellation controls for eligible bookings. Display UTC event times in the
  browser's local time.
- Do not implement payments, email notifications, individual seat selection, or
  other unrequested features.

## Architecture and data integrity

- Keep routes, controllers, services, models, and middleware separate.
- Put business logic in services. Keep the Express app separate from server
  startup so it can be tested without opening a listening port.
- Use three primary collections: Users, Events, and Bookings.
- Use JWT and bcrypt for authentication, with role-based authorization for
  administrative operations.
- Use MongoDB transactions and atomic conditional updates for booking and
  cancellation to prevent overbooking and maintain consistency.
- Prefer MongoDB Atlas with transaction support. Keep the test database separate
  from development data, and verify database connectivity and transaction
  support before implementing booking functionality.
- Use React Context API for frontend authentication; do not add Redux.
- Avoid unnecessary dependencies and abstractions. Surface errors clearly;
  do not silently swallow failures or return success-shaped fallbacks.
- Never hardcode or expose passwords, tokens, database credentials, or other
  secrets. Keep actual credentials in ignored environment files and never put
  them in source, conversation history, reports, or screenshots.

## Approved technologies

- Frontend: React, Vite, JavaScript, HTML5, CSS3, Tailwind CSS, React Router DOM,
  Axios, and React Context API.
- Backend: Node.js, Express, MongoDB, and Mongoose.
- Authentication: JWT and bcrypt.
- Backend tests: Jest and Supertest.
- Frontend tests: Vitest and React Testing Library.
- Version control: a fresh Git repository for this assessment.

## Required development workflow

1. Work on one approved task or module at a time.
2. Before business functionality, propose requirements, acceptance criteria,
   affected files, and focused test cases. Identify assumptions and risks.
3. Wait for explicit approval before creating or modifying files for that task.
4. Follow Red-Green-Refactor. Write and execute failing tests first; show the
   failure and wait for confirmation before implementing functionality.
5. Implement only enough to pass the approved tests. Run relevant tests and
   refactor only after they pass.
6. Do not claim tests pass unless they were actually executed. Report failures,
   blockers, and incomplete requirements plainly.
7. Preserve existing behavior and avoid unrelated changes. Update directly
   related documentation.
8. Explain important decisions in beginner-friendly language.

## Git and assessment deliverables

- Keep separate, meaningful commits for initialization and Red, Green, and
  meaningful Refactor stages. Never commit, push, deploy, or delete files
  without explicit user permission.
- Suggest descriptive commit messages. For every AI-assisted commit, include
  two blank lines before this trailer:

  `Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>`

- Maintain a comprehensive README with setup instructions, screenshots, test
  results, and a factual section titled **My AI Usage**.
- Preserve complete, unedited AI conversation history in the root `prompts/`
  folder (or use public share links), with only assessment-permitted redactions.
- Keep screenshots in `screenshots/` and automated test/coverage reports in
  `reports/`.
