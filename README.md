# Token Authentication System

A simple token-based authentication system using Express.js backend and vanilla HTML/CSS/JS frontend. Features cookie-based session management with automatic expiration.

## Features

- User signup and login with password hashing (bcrypt)
- Cookie-based session management
- Automatic logout on session expiration
- Live countdown timer showing remaining session time
- Clean, minimal UI design
- PostgreSQL database for user storage
- Session persists across browser sessions (while cookie is valid)

## Project Structure

```
token_verification/
├── client/
│   ├── index.html          # Login/Signup page
│   ├── dashboard.html      # Protected dashboard
│   ├── styles.css          # Styling
│   ├── auth.js            # Authentication logic
│   └── dashboard.js       # Dashboard and timer logic
├── server/
│   ├── server.js          # Express server
│   ├── db.js              # PostgreSQL connection
│   ├── package.json       # Dependencies
│   └── .env               # Environment variables
└── README.md
```

## Prerequisites

- Node.js (v14 or higher)
- PostgreSQL (installed but not necessarily running)
- npm or yarn

## Setup Instructions

### 1. Install PostgreSQL

If you don't have PostgreSQL installed:
- **Windows**: Download from [postgresql.org](https://www.postgresql.org/download/windows/)
- **macOS**: `brew install postgresql`
- **Linux**: `sudo apt-get install postgresql`

### 2. Create Database

Start PostgreSQL service and create the database:

```bash
# Start PostgreSQL (if not running)
# Windows: Start from Services or pgAdmin
# macOS: brew services start postgresql
# Linux: sudo service postgresql start

# Connect to PostgreSQL
psql -U postgres

# Create database
CREATE DATABASE token_auth_db;

# Exit
\q
```

### 3. Configure Environment

Edit `server/.env` and update with your PostgreSQL credentials:

```env
PORT=3000
DB_USER=postgres
DB_HOST=localhost
DB_NAME=token_auth_db
DB_PASSWORD=your_actual_password
DB_PORT=5432
COOKIE_SECRET=change_this_to_a_random_string
```

### 4. Install Dependencies

```bash
cd server
npm install
```

### 5. Run the Server

```bash
npm start
```

The server will:
- Start on `http://localhost:3000`
- Automatically create the `users` table if it doesn't exist
- Serve the client files

## Testing

### Initial Testing (1 Minute Expiration)

The system is configured with **1-minute session expiration** for testing purposes.

1. Open `http://localhost:3000` in your browser
2. Create a new account (signup form)
3. You'll be redirected to the dashboard
4. Watch the countdown timer - it should show 1 minute
5. Wait for 1 minute - you'll be automatically logged out
6. Try logging in again - notice the timer continues from where the cookie expires (doesn't reset)

### Production Configuration (15 Days)

Once you've verified everything works:

1. Open `server/server.js`
2. Find line 12-13:
   ```javascript
   const COOKIE_MAX_AGE = 60000; // 1 minute = 60000ms
   // const COOKIE_MAX_AGE = 1296000000; // 15 days = 1296000000ms
   ```
3. Comment the first line and uncomment the second:
   ```javascript
   // const COOKIE_MAX_AGE = 60000; // 1 minute = 60000ms
   const COOKIE_MAX_AGE = 1296000000; // 15 days = 1296000000ms
   ```
4. Restart the server
5. New logins will now have 15-day sessions

## API Endpoints

- `POST /api/signup` - Create new user account
- `POST /api/login` - Authenticate user
- `GET /api/verify` - Check session validity
- `POST /api/logout` - Clear session
- `GET /` - Login/Signup page
- `GET /dashboard` - Protected dashboard

## Cookie Behavior

- Cookies are set with `httpOnly` flag for security
- Session expiration time is stored in the cookie
- Timer doesn't reset on re-login - continues from original expiration
- Cookies persist across browser sessions
- Automatic cleanup on expiration

## Security Features

- Password hashing with bcrypt (10 salt rounds)
- HTTP-only cookies for auth tokens
- Signed cookies for tamper protection
- CORS configuration
- Input validation
- Unique username constraint

## Development

For development with auto-reload:

```bash
npm run dev
```

## Troubleshooting

**Database connection error:**
- Verify PostgreSQL is running
- Check credentials in `.env`
- Ensure database `token_auth_db` exists

**Cookie not being set:**
- Check browser privacy settings
- Ensure server is running on correct port
- Verify CORS settings if using different ports

**Session expires immediately:**
- Check system clock is correct
- Verify `COOKIE_MAX_AGE` value in `server.js`

## License

This is a university project for educational purposes.

