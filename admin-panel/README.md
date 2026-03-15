# Meru University – Queue System Admin Panel

## Prerequisites
- Node.js v18+ → https://nodejs.org
- MySQL 8+ with the `meru_queue_system` database imported from `Schema.sql`

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. Configure the database in `.env`:
   ```
   DB_HOST=localhost
   DB_USER=root
   DB_PASSWORD=your_password
   DB_NAME=meru_queue_system
   SESSION_SECRET=change_this_secret
   PORT=3000
   ```

3. Import the schema into MySQL:
   ```bash
   mysql -u root -p < ../Schema.sql
   ```

4. Start the server:
   ```bash
   npm start
   # or for development with auto-reload:
   npm run dev
   ```

5. Open http://localhost:3000

## Demo Login
- Username: `admin`
- Password: `demo123`

## Project Structure
```
admin-panel/
├── server.js               # Express app entry point
├── package.json
├── .env                    # DB & session config
├── middleware/
│   └── auth.js             # Session auth guard
├── models/
│   └── db.js               # MySQL connection pool
├── controllers/
│   ├── authController.js   # Login / logout
│   └── queueController.js  # All queue operations
├── routes/
│   ├── authRoutes.js
│   └── queueRoutes.js
└── public/
    ├── index.html          # Login page
    ├── dashboard.html      # Main admin dashboard
    ├── css/style.css
    └── js/app.js
```

## API Endpoints
| Method | Route | Description |
|--------|-------|-------------|
| POST | /admin/login | Authenticate admin |
| POST | /admin/logout | End session |
| GET  | /admin/me | Current session info |
| GET  | /queue/dashboard | Dashboard stats |
| GET  | /queue/current | Currently serving |
| GET  | /queue/waiting | Waiting + held list |
| GET  | /queue/priority | High/urgent entries |
| GET  | /queue/monitor | All active entries |
| POST | /queue/call-next | Call next in queue |
| POST | /queue/call-priority | Call urgent/high |
| POST | /queue/hold | Hold a queue entry |
| POST | /queue/skip | Skip a queue entry |
| POST | /queue/resume | Resume held entry |
| POST | /queue/complete | Complete service |
