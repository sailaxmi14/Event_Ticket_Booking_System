# EventHub – Event Ticket Booking System

A full-stack Event Ticket Booking System developed as part of the Incubyte TDD Kata assessment using the MERN stack, Test-Driven Development (TDD), and AI-assisted development.

EventHub enables customers to discover upcoming events, book tickets, and manage their bookings. Administrators can manage events, ticket availability, registered customers, and booking records.

## Project Status

Completed, tested, deployed, and submitted for assessment.

- **Live Application:** https://eventbookingsystem-535b2.web.app
- **Backend API:** https://eventhub-backend-nppe.onrender.com
- **GitHub Repository:** https://github.com/sailaxmi14/Event_Ticket_Booking_System
- **API Health Check:** https://eventhub-backend-nppe.onrender.com/api/health

## Features

### Customer Features

- User registration and secure login.
- Personalized welcome dashboard.
- Browse upcoming events.
- Search events by name, venue, and category.
- Filter events by date and ticket price range.
- Book multiple tickets based on seat availability.
- View confirmed and cancelled bookings.
- Cancel eligible bookings before the event starts.
- Automatic seat restoration after cancellation.
- Responsive interface for desktop and mobile devices.

### Administrator Features

- Secure administrator login.
- Administrator dashboard.
- Create, update, and delete events.
- Add additional seats to existing events.
- View registered customers.
- View individual customer booking history.
- View and filter all bookings.
- Prevent duplicate event codes.
- Prevent deletion of events with booking history.
- Prevent rescheduling of events with confirmed bookings.

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React.js, JavaScript, HTML5, CSS3, Tailwind CSS, Vite |
| Backend | Node.js, Express.js |
| Database | MongoDB Atlas, Mongoose |
| Authentication | JWT, bcrypt |
| API Communication | Axios, REST APIs |
| Backend Testing | Jest, Supertest |
| Frontend Testing | Vitest, React Testing Library |
| Version Control | Git, GitHub |
| Frontend Deployment | Firebase Hosting |
| Backend Deployment | Render |
| AI Tools | ChatGPT, GitHub Copilot |

## System Architecture

The application follows a layered, modular architecture that separates presentation, business logic, authentication, and database operations.

Application flow:

**React Frontend → Express REST API → Middleware → Controllers → Services → Mongoose → MongoDB Atlas**

This separation improves maintainability, testability, scalability, and code readability.

## Project Structure

```text
Event_Ticket_Booking_System/
├── backend/
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── models/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── utils/
│   │   ├── validators/
│   │   ├── app.js
│   │   └── server.js
│   ├── scripts/
│   ├── tests/
│   └── package.json
├── frontend/
│   ├── public/
│   ├── src/
│   └── package.json
├── prompts/
├── screenshots/
├── reports/
├── .gitignore
└── README.md
```

## Local Installation and Setup

### Prerequisites

- Node.js 22.12 or later
- npm
- Git
- MongoDB Atlas account or a MongoDB replica set supporting transactions

### 1. Clone the Repository

```bash
git clone https://github.com/sailaxmi14/Event_Ticket_Booking_System.git
cd Event_Ticket_Booking_System
```

### 2. Backend Setup

```bash
cd backend
npm ci
```

Create a `.env` file inside the backend directory using the following configuration:

```env
NODE_ENV=development
PORT=5000
MONGODB_URI=your_development_database_uri
MONGODB_TEST_URI=your_separate_test_database_uri
JWT_SECRET=your_secure_jwt_secret
JWT_EXPIRES_IN=1h
ADMIN_NAME=Demo Admin
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=your_secure_admin_password
FRONTEND_ORIGIN=http://localhost:5173
```

Use separate development and testing databases. The test database should be named `event_ticket_test`.

Create the administrator account:

```bash
npm run seed:admin
```

Start the backend server:

```bash
npm run dev
```

Backend URL:

http://localhost:5000

### 3. Frontend Setup

Open another terminal:

```bash
cd frontend
npm ci
```

Create a `.env` file inside the frontend directory:

```env
VITE_API_BASE_URL=http://localhost:5000/api
```

Start the frontend application:

```bash
npm run dev
```

Frontend URL:

http://localhost:5173

## Live Demo and Admin Access

**Live Application:** https://eventbookingsystem-535b2.web.app

### Customer Access

Customers can register and log in directly through the application.

### Administrator Access
### Administrator Access

For assessment and demonstration purposes, use the following credentials to access the administrator dashboard.

| Field | Credentials |
|---|---|
| Admin Name | Madhuri |
| Admin Email | admin@gmail.com |
| Admin Password | admin123 |

**Login URL:** https://eventbookingsystem-535b2.web.app/login

The administrator can create, update, and delete events, manage seat availability, view registered customers, and review booking records.

For local testing, configure the administrator environment variables in the backend `.env` file and execute:

```bash
npm run seed:admin
```

Administrator credentials and sensitive environment variables are intentionally excluded from the public repository for security reasons.

## REST API Endpoints

### Authentication

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/register` | Register a customer |
| POST | `/api/auth/login` | Authenticate a user |

### Event Management

| Method | Endpoint | Access |
|---|---|---|
| POST | `/api/events` | Administrator |
| GET | `/api/events` | Authenticated users |
| GET | `/api/events/search` | Authenticated users |
| PUT | `/api/events/:id` | Administrator |
| DELETE | `/api/events/:id` | Administrator |
| POST | `/api/events/:id/add-seats` | Administrator |

### Booking Management

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/events/:id/book` | Book event tickets |
| GET | `/api/bookings/me` | View personal bookings |
| POST | `/api/bookings/:id/cancel` | Cancel an eligible booking |

### Additional Administrator APIs

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/admin/users` | View registered customers |
| GET | `/api/admin/bookings` | View all bookings |
| GET | `/api/admin/users/:id/bookings` | View customer booking history |

Protected endpoints require a valid JWT. Administrator endpoints additionally require administrator authorization.

## Database Design

The application uses three primary MongoDB collections.

### Users

Stores user information, unique email addresses, hashed passwords, and user roles.

### Events

Stores unique event codes, event names, venues, categories, dates, ticket prices, and available seats.

### Bookings

Stores user and event references, ticket quantities, original ticket prices, total booking amounts, booking timestamps, and booking status.

## Business Rules and Data Integrity

- Event codes must be unique.
- Ticket quantities must be positive whole numbers.
- Customers cannot book more tickets than available seats.
- Past events cannot be booked.
- Only booking owners can cancel their bookings.
- Bookings cannot be cancelled after the event starts.
- A booking cannot be cancelled twice.
- Successful cancellations automatically restore seats.
- Events with booking history cannot be deleted.
- Events with confirmed bookings cannot be rescheduled.
- Existing booking prices remain unchanged when event prices are updated.

## Concurrency and Transaction Management

MongoDB transactions are used to maintain consistency between event inventory and booking records.

Booking creation, cancellation, event deletion, and confirmed-booking rescheduling coordinate through the shared Event document.

Atomic conditional inventory updates prevent overbooking when multiple customers attempt to book tickets simultaneously.

If a transaction fails, related database changes are rolled back to prevent inconsistent booking and inventory records.

Booking records preserve unit prices and total prices using Decimal128 so that subsequent event price changes do not affect existing bookings.

## Security

- Password hashing using bcrypt.
- JWT-based authentication.
- Role-based administrator authorization.
- Booking ownership verification.
- Backend input validation.
- Environment-based CORS configuration.
- Sensitive credentials excluded from version control.
- Protected administrator and booking endpoints.
- Password hashes excluded from user-facing responses.

The frontend separates customer booking workflows from administrator management workflows. Backend booking permissions remain unchanged for authenticated users.

## Test-Driven Development

The project follows the Red-Green-Refactor approach:

1. **Red:** Write tests for expected behavior and observe failures.
2. **Green:** Implement the functionality required to pass the tests.
3. **Refactor:** Improve implementation quality while preserving behavior.

The test suite covers authentication, authorization, event management, booking operations, input validation, concurrent booking requests, transaction rollback, cancellation, and frontend behavior.

Some regression and additional coverage tests were introduced after existing functionality was implemented. Certain failing-test and implementation changes were not recorded in separate commits. These deviations are acknowledged rather than presenting the entire development history as strictly test-first.

## Test Execution

### Backend Tests

```bash
cd backend
npm test
```

### Backend Coverage

```bash
npm run test:coverage
```

### Frontend Tests

```bash
cd frontend
npm test -- --run
```

### Frontend Production Build

```bash
npm run build
```

## Final Test Results

Test execution date: December 13, 2026.

| Test Category | Passed | Failed |
|---|---:|---:|
| Backend | 234 | 0 |
| Frontend | 58 | 0 |
| **Total** | **292** | **0** |

- Backend test suites: 21
- Frontend test files: 9
- Production frontend build: Successful
- Frontend lint errors: 0
- Frontend lint warnings: 14

### Backend Code Coverage

| Metric | Coverage |
|---|---:|
| Statements | 93.36% |
| Branches | 86.57% |
| Functions | 98.83% |
| Lines | 93.48% |

Detailed test results are documented in [Test Report](reports/TEST_REPORT.md).

## Production Bug Investigation and Resolution

During production testing, an issue was identified when administrators attempted to update event details for events with confirmed bookings.

The backend incorrectly treated the presence of a date-time field in an update request as an actual rescheduling operation, even when the event date had not changed.

The issue was resolved by:

- Adding backend and frontend regression tests.
- Comparing the submitted date-time with the stored event date-time.
- Omitting unchanged date-time values from frontend update requests.
- Preserving restrictions against actual rescheduling of events with confirmed bookings.
- Running the complete automated regression suite.
- Redeploying the updated application and manually verifying the affected workflow.

Existing booking prices and seat inventory remain protected.

## Application Screenshots

### Landing Page

![Landing Page](screenshots/landingpage.png)

### Login

![Login](screenshots/loginpage.png)

### Registration

![Registration](screenshots/createaccount.png)

### Customer Dashboard

![Customer Dashboard](screenshots/userDashboard.png)

### Search and Filters

![Search and Filters](screenshots/searchFilters.png)

### Ticket Booking

![Ticket Booking](screenshots/ticketBook.png)

### My Bookings

![My Bookings](screenshots/mybookings.png)

### Booking Cancellation

![Booking Cancellation](screenshots/cancel%20booking.png)

### Administrator Dashboard

![Administrator Dashboard](screenshots/adminDashboard.png)

### Manage Events

![Manage Events](screenshots/manageEvents.png)

### Create Event

![Create Event](screenshots/create%20event.png)

### Manage Users

![Manage Users](screenshots/manage%20users.png)

### All Bookings

![All Bookings](screenshots/all%20bookings.png)

## Deployment

The application is deployed using the following infrastructure:

- **Firebase Hosting:** React frontend.
- **Render:** Node.js and Express backend.
- **MongoDB Atlas:** Persistent database.
- **GitHub:** Source code and version control.

The frontend communicates with the deployed backend through REST APIs.

The Render free-tier service may experience a cold start after periods of inactivity. The first API request may therefore take longer than subsequent requests.

## My AI Usage

### AI Tools Used

- ChatGPT
- GitHub Copilot in Visual Studio Code

### How AI Was Used

ChatGPT assisted with requirement analysis, architecture planning, database design, API design, development planning, prompt creation, debugging guidance, deployment guidance, and documentation.

GitHub Copilot assisted extensively with application implementation, automated test generation, code refactoring, debugging, and documentation.

The development process involved reviewing proposed changes, approving implementation steps, executing tests, manually verifying application workflows, and resolving identified issues.

AI assistance was also used to investigate transaction safety, concurrent bookings, overbooking prevention, and production issues.

AI-assisted commits include co-author attribution. A formatting deviation was identified in one commit's attribution spacing.

Assessment-related AI conversation records are intended to be provided in the `prompts/` directory for transparency.

### Reflection

This project helped me understand how AI can support the complete software development lifecycle, from requirement analysis to production deployment.

I learned that AI-generated code must be reviewed and tested rather than accepted without verification. Working with MongoDB transactions, concurrent booking requests, regression tests, and production debugging improved my understanding of reliable full-stack application development.

AI helped accelerate implementation, but understanding business requirements, validating functionality, reviewing results, and making development decisions remained essential throughout the project.

## Known Limitations

- Real payment gateway integration is not included.
- Individual seat selection is not supported.
- Seat availability is refreshed through API requests rather than real-time WebSocket updates.
- Authentication tokens are maintained in frontend memory, so refreshing the application requires users to log in again.
- Administrator event listing focuses on upcoming events.
- Administrator user and booking lists do not currently implement server-side pagination.
- Render free-tier cold starts may affect initial response times.
- Some frontend lint warnings remain.
- The backend dependency audit identified 18 moderate findings in development and testing dependencies. The production-only dependency audit reported no vulnerabilities at the time of verification.

## Future Enhancements

- Payment gateway integration.
- Real-time seat availability.
- Individual seat selection.
- Email booking confirmations.
- Downloadable electronic tickets.
- Server-side pagination.
- Advanced administrator analytics.
- Improved monitoring and performance optimization.

## Author

**Venkata Sai Lakshmi Satyavarapu**

Developed as part of the Incubyte TDD Kata assessment using modern full-stack development practices and transparent AI assistance.
