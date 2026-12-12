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

## Event deletion integration limitation

The current event deletion endpoint does not check booking history because the
Booking model has not been implemented. Before considering deletion safe, the
Booking module must prevent deleting any event with booking history, including
cancelled bookings, and protect booking creation versus deletion from races
using an appropriate transaction or atomic coordination strategy. The Booking
module must also snapshot price at booking time and restrict rescheduling events
with confirmed bookings. Add concurrency tests for the deletion and booking
rules. Until those protections are implemented and tested, do not treat event
deletion or rescheduling as safe for events that may have bookings.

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
