# FleetTrack

A fleet management application built with React, Express, Node.js, and MongoDB.

## Project structure

- `client/` contains the React single-page application, built and served locally with Vite.
- `server/` contains the Express REST API and Mongoose database connection.
- API routes use the `/api/v1` prefix; `GET /api/v1/health` is the initial health endpoint.

## Prerequisites

- Node.js 20.19 or newer with npm workspaces support
- MongoDB running locally, or a MongoDB connection string

## Local setup

1. Copy `.env.example` to `.env`; configure `MONGODB_URI`, `CLIENT_ORIGIN`, a unique `ADMIN_EMAIL`/`ADMIN_PASSWORD`, and a random `AUTH_TOKEN_SECRET` of at least 32 characters.
2. Install dependencies from the repository root with `npm install`.
3. Provision the one-time administrator with `npm run seed:admin --workspace server`. The password is stored as a bcrypt hash; the command refuses to overwrite an existing administrator.
4. Start the API and React development server together with `npm run dev`.
5. Open the Vite URL shown in the terminal (normally `http://localhost:5173`) and sign in.

The API listens on port `5000` by default. `CLIENT_ORIGIN` controls which browser origin may call the API. Sessions use a signed eight-hour JWT in an `HttpOnly`, `SameSite=Strict` cookie, marked `Secure` in production. Login is rate-limited; there is no public signup or role management. Do not commit `.env` or real credentials.

The `.env.example` file intentionally leaves administrator credentials and the JWT signing secret blank. Supply unique values before starting the API or running the seed command. The API rejects known example/placeholder values; use a random signing secret of at least 32 characters and an administrator password of at least 12 characters.

## Scripts

- `npm run dev` starts the client and API in development mode.
- `npm run seed:admin --workspace server` provisions the initial admin account once.
- `npm run build` creates the production client bundle.
- `npm test` runs the available client and server test suites.

## API

The vehicle, driver, trip, and maintenance resources each support:

- `GET /api/v1/{vehicles|drivers|trips|maintenance}` to list records.
- `POST /api/v1/{vehicles|drivers|trips|maintenance}` to create records.
- `GET /api/v1/{vehicles|drivers|trips|maintenance}/:id` to retrieve a record.
- `PATCH /api/v1/{vehicles|drivers|trips|maintenance}/:id` to update supplied fields.
- `DELETE /api/v1/{vehicles|drivers|trips|maintenance}/:id` to delete a record.

Trips reference a vehicle and driver and accept schedule times, route locations, distance, and a lifecycle status. The API rejects overlapping assignments, unavailable vehicles, inactive drivers, and trips scheduled after a driver's license expiry. New trips start as planned; status changes follow the trip lifecycle. Maintenance records reference a vehicle and include a category, scheduled/completed dates, cost, odometer, and lifecycle status.

Authentication routes are `POST /api/v1/auth/login`, `POST /api/v1/auth/logout`, and `GET /api/v1/auth/me`. Only login and health are public; all other API routes require the admin session cookie. Login accepts `{ "email": "...", "password": "..." }`. The client must use the configured origin and send credentialed requests.

`GET /api/v1/dashboard/summary` returns fleet counts, monthly completed maintenance cost, and upcoming trips and services. `GET /api/v1/reports?from=YYYY-MM-DD&to=YYYY-MM-DD` returns trip totals/distance, per-vehicle and per-driver activity, fleet utilization, and maintenance totals by category. The report dates are inclusive UTC calendar days and may span at most 366 days; if omitted, the API uses the last 30 days.

List routes accept `page` (default `1`), `limit` (default `20`, maximum `100`), `search`, and resource filters such as `status`; vehicles also accept `type`, trips accept `vehicleId` and `driverId`, and maintenance accepts `vehicleId`. Responses wrap records in `data`; lists include `pagination`; trip and maintenance records include populated vehicle/driver summaries. Errors use `{ "error": { "message": "..." } }`. Duplicate registration and license numbers return HTTP `409`, invalid input returns `400`, and missing records return `404`. Vehicles or drivers with operational history cannot be deleted; mark them inactive instead.

## Known limitations

- Login rate limits are in-memory and per server process; deployments behind shared proxies or multiple instances need proxy-aware configuration and a shared rate-limit store.
- Sessions remain valid until their eight-hour expiry if an admin record is deleted; there is no explicit session revocation yet.
- Cookie protection relies on `SameSite=Strict` and the configured CORS origin; there is no separate CSRF token/origin-check middleware.
- Trip overlap checks and vehicle/driver history deletion guards use check-then-write operations and are not concurrency-safe.

The responsive client includes administrator sign-in, create/read/update/delete screens for vehicles, drivers, trips, and maintenance, plus live dashboard summaries and filtered reports.




## Application Screenshots

### Screenshot 1
![FleetTrack Screenshot 1](<Screenshot 2026-12-18 162048.png>)

### Screenshot 2
![FleetTrack Screenshot 2](<Screenshot 2026-12-18 162149.png>)

### Screenshot 3
![FleetTrack Screenshot 3](<Screenshot 2026-12-18 162207.png>)

### Screenshot 4
![FleetTrack Screenshot 4](<Screenshot 2026-12-18 162311.png>)

### Screenshot 5
![FleetTrack Screenshot 5](<Screenshot 2026-12-18 162331.png>)

### Screenshot 6
![FleetTrack Screenshot 6](<Screenshot 2026-12-18 162343.png>)
