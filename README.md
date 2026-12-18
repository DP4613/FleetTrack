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

### Sign In Page - Screenshot 1
<img width="1840" height="952" alt="Screenshot 2026-12-18 162048" src="https://github.com/user-attachments/assets/736051d7-7543-4fc3-9095-3e88d9c3c7c2" />


### Dashboard - Screenshot 2
<img width="1891" height="860" alt="Screenshot 2026-12-18 162207" src="https://github.com/user-attachments/assets/bfcfc736-a684-40b0-97eb-5084779916af" />

### Vehicles Page - Screenshot 3
<img width="1891" height="860" alt="Screenshot 2026-12-18 162207" src="https://github.com/user-attachments/assets/1fa588f4-871c-46c6-a81b-71b2833e2610" />
>)

### Drivers - Screenshot 4
<img width="1910" height="937" alt="Screenshot 2026-12-18 162311" src="https://github.com/user-attachments/assets/95d54c00-1b86-4390-b907-775ab1ef9677" />
>)

### Trips Page - Screenshot 5
<img width="1887" height="877" alt="Screenshot 2026-12-18 162321" src="https://github.com/user-attachments/assets/47fbd7ac-935d-44a6-9542-9c4a19c1caa8" />
>)

### Maintainance Page - Screenshot 6
<img width="1886" height="866" alt="Screenshot 2026-12-18 162331" src="https://github.com/user-attachments/assets/272e8965-63cd-46e5-ab88-e6f2550fd05f" />
>)





# AI Development Experience – Code0

During the development of my FleetTrack project, I used the Code0 VS Code Extension to help me write code, understand the project and fix errors.

Code0 helped me with frontend development, backend development, MongoDB connection and debugging.

I did not simply copy the code suggested by Code0. I checked the code, ran the application and tested the features myself.

## 1. Understanding the Project Structure

**What I wanted to do:**

I wanted to understand how to organize my MERN Stack project.

**How Code0 helped me:**
- Helped me understand the React frontend.
- Explained the Node.js and Express backend.
- Suggested how to organize project files and folders.

**What I checked myself:**
- Checked all project folders and files.
- Understood how frontend and backend work together.
- Ran the application.

**Final Result:**

I created a separate structure for frontend, backend and database operations.

## 2. Frontend Development Using React

**What I wanted to do:**

I wanted to create a simple and user-friendly FleetTrack dashboard.

**How Code0 helped me:**
- Helped me create React components.
- Suggested ways to design dashboard pages.
- Helped with navigation and frontend functionality.
- Suggested ways to connect the frontend with backend APIs.

**What I checked myself:**
- Opened the application in the browser.
- Checked different pages.
- Tested buttons, forms and navigation.

**Final Result:**

I developed the frontend of FleetTrack using React.js.

## 3. Backend Development Using Node.js and Express.js

**What I wanted to do:**

I wanted to create backend APIs to manage fleet information.

**How Code0 helped me:**
- Helped me understand Express.js routes.
- Suggested ways to create API endpoints.
- Helped organize backend code.
- Suggested ways to handle errors.

**What I checked myself:**
- Started the backend server.
- Tested API requests.
- Checked API responses.
- Verified that the frontend could communicate with the backend.

**Final Result:**

I developed backend functionality using Node.js and Express.js.

## 4. MongoDB Database Connection

**What I wanted to do:**

I wanted to connect MongoDB with my FleetTrack application.

**How Code0 helped me:**
- Helped me understand MongoDB configuration.
- Assisted with database connection issues.
- Explained database operations.
- Suggested ways to store and retrieve data.

**What I checked myself:**
- Checked the MongoDB connection.
- Verified database operations.
- Added and retrieved application data.
- Checked whether the data was saved correctly.

**Final Result:**

I successfully connected MongoDB with the backend and used it to store application data.

## 5. Debugging and Testing

**What I wanted to do:**

I wanted to find and fix errors in my application.

**How Code0 helped me:**
- Helped me understand error messages.
- Suggested possible solutions.
- Assisted with frontend and backend debugging.
- Suggested improvements to the code.

**What I checked myself:**
- Ran the application again after fixing errors.
- Tested important features.
- Checked database connectivity.
- Verified that the application was working correctly.

**Final Result:**

I fixed the issues identified during development and improved the working of my application.

## Conclusion

Code0 helped me during different stages of my FleetTrack project.

It made it easier for me to understand the code, develop features and solve errors.

I also learned how MongoDB, Express.js, React.js and Node.js work together in a full-stack application.

I personally checked and tested the code to understand how the application works.

**Development Tool:** Code0 VS Code Extension

**Project Name:** FleetTrack – Fleet Management System

**Developer:** Dnyaneshwar Palave
### Screenshot 1 Code0 Use -
<img width="1913" height="1016" alt="Screenshot 2026-12-18 004108" src="https://github.com/user-attachments/assets/9b899cf2-1b68-4cba-afe6-c4ac2fbbef52" />

### Screenshot 2 Code0 Use -
<img width="1862" height="1022" alt="Screenshot 2026-12-18 003829" src="https://github.com/user-attachments/assets/b81784ba-72f5-41ae-abbf-26b8aa24eb18" />

### Screenshot 3 Code0 Use -
<img width="1917" height="1010" alt="Screenshot 2026-12-18 001442" src="https://github.com/user-attachments/assets/e59cf781-156f-4c93-b145-9152746d2b9e" />

### Screenshot 4 Code0 Use -
<img width="1913" height="1016" alt="Screenshot 2026-12-18 004108" src="https://github.com/user-attachments/assets/d18850de-9ed6-42ff-82fc-5a37eb23d610" />

