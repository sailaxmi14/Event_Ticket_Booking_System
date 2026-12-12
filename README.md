# Event Ticket Booking System

Incubyte TDD Kata assessment: a full-stack event ticket booking application.

## Project status

Project initialization is in progress. Features and test results will be
documented as they are approved and implemented.

## Technology

JavaScript, React, Vite, Tailwind CSS, Node.js, Express, MongoDB, and Mongoose.

## Setup and usage

Setup instructions will be added after the backend and frontend foundations are
complete. Do not commit credentials; configure them in local environment files.

## Tests and reports

Test instructions and actual execution results will be recorded here. Coverage
reports will be generated under `reports/backend-coverage/`.

## Event and booking concurrency safeguards

Booking creation, cancellation, event deletion, and confirmed-booking
rescheduling use MongoDB transactions in the Atlas test database. Event and
booking writes coordinate on the shared Event document. Deletion checks any
booking history, including cancelled bookings, before deleting. Rescheduling
checks for confirmed bookings before applying date changes. Booking history
stores Decimal128 unit and total prices so later event price changes do not
alter existing bookings.

## Customer and administrator interfaces

EventHub separates customer booking workflows from administrator event
management in the frontend. Customers can book and manage their bookings;
administrators can view events and manage event details and inventory without
customer booking controls. This is an application UI design decision; backend
booking permissions remain unchanged.

Administrators can also review registered customer details and booking counts,
open an individual customer's read-only booking history, and search/filter all
confirmed and cancelled bookings. These views expose no account-management or
booking-mutation actions and are protected by administrator authorization.

## Dependency audit note

As of 2026-12-11, `npm audit` reports 18 moderate findings in development/test
dependencies; `npm audit --omit=dev` reports no production dependency
vulnerabilities. A non-forced audit fix did not resolve all findings. Revisit
them before final submission; no forced fix was applied.

## Screenshots

Application screenshots will be added to `screenshots/` after the UI is ready.

## My AI Usage

AI tool used: GitHub Copilot in VS Code. It was used to help plan the project
architecture and TDD workflow. This section will be updated with specific
development uses and a reflection as the assessment progresses.
