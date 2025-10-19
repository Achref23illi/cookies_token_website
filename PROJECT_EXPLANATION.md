# Token Authentication System - Complete Explanation

## Table of Contents
1. [Project Overview](#project-overview)
2. [Architecture](#architecture)
3. [Database Schema](#database-schema)
4. [Authentication Flow](#authentication-flow)
5. [Session Management](#session-management)
6. [Code Explanation](#code-explanation)
7. [How Everything Works Together](#how-everything-works-together)

---

## Project Overview

This is a **token-based authentication system** that uses:
- **Backend**: Express.js server (Node.js)
- **Frontend**: Vanilla HTML, CSS, JavaScript
- **Database**: PostgreSQL
- **Authentication**: Cookie-based sessions with bcrypt password hashing
- **Key Feature**: Session timer that continues counting down even after logout/login

### Project Structure
```
token_verification/
├── client/                  # Frontend files
│   ├── index.html          # Login/Signup page
│   ├── dashboard.html      # Protected page (requires authentication)
│   ├── styles.css          # Clean, minimal styling
│   ├── auth.js             # Handles login/signup
│   └── dashboard.js        # Timer and session management
├── server/                  # Backend files
│   ├── server.js           # Express server with all API endpoints
│   ├── db.js               # PostgreSQL connection and table setup
│   ├── package.json        # Node.js dependencies
│   └── .env                # Environment variables (passwords, secrets)
└── README.md
```

---

## Architecture

```mermaid
graph TB
    subgraph "Client Side - Browser"
        A[HTML Pages]
        B[JavaScript Auth Logic]
        C[Cookies Storage]
    end
    
    subgraph "Server Side - Express"
        D[Express Server]
        E[API Endpoints]
        F[Cookie Parser]
        G[Bcrypt Password Hashing]
    end
    
    subgraph "Database - PostgreSQL"
        H[(Users Table)]
    end
    
    A -->|User Actions| B
    B -->|HTTP Requests| D
    D --> E
    E --> F
    E --> G
    E -->|Query| H
    H -->|Response| E
    E -->|Set Cookies| C
    C -->|Send Cookies| D
    D -->|HTML/JSON| A
```

---

## Database Schema

### Users Table

```sql
CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  username VARCHAR(50) UNIQUE NOT NULL,
  password VARCHAR(255) NOT NULL,
  session_expires_at BIGINT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

| Column | Type | Description |
|--------|------|-------------|
| `id` | SERIAL | Auto-incrementing user ID (Primary Key) |
| `username` | VARCHAR(50) | Unique username |
| `password` | VARCHAR(255) | Hashed password (using bcrypt) |
| `session_expires_at` | BIGINT | Timestamp when session expires (in milliseconds) |
| `created_at` | TIMESTAMP | When the user was created |

**Key Point**: The `session_expires_at` column is crucial - it stores when the user's session should expire, ensuring the timer doesn't reset on re-login.

---

## Authentication Flow

### 1. Signup Flow

```mermaid
sequenceDiagram
    participant U as User
    participant F as Frontend (auth.js)
    participant S as Server (Express)
    participant D as Database (PostgreSQL)
    participant C as Cookies

    U->>F: Fill signup form & submit
    F->>F: Validate input (username ≥3, password ≥6)
    F->>S: POST /api/signup {username, password}
    S->>S: Hash password with bcrypt
    S->>S: Calculate expiresAt = now + 1 minute
    S->>D: INSERT user with session_expires_at
    D->>S: Return new user data
    S->>C: Set cookies (authToken, username, expiresAt)
    S->>F: Return success {username, expiresAt}
    F->>U: Redirect to /dashboard
```

**What Happens:**
1. User enters username and password
2. Frontend validates the input
3. Password is sent to server (over HTTP, ideally use HTTPS in production)
4. Server hashes the password using bcrypt (salt rounds: 10)
5. Server calculates session expiration: `Date.now() + 60000` (1 minute for testing)
6. User is stored in database with the expiration time
7. Server creates 3 cookies:
   - `authToken` (httpOnly, signed) - the user ID
   - `username` (readable by JS) - for display
   - `expiresAt` (readable by JS) - for countdown timer
8. User is redirected to dashboard

---

### 2. Login Flow

```mermaid
sequenceDiagram
    participant U as User
    participant F as Frontend (auth.js)
    participant S as Server (Express)
    participant D as Database
    participant C as Cookies

    U->>F: Fill login form & submit
    F->>S: POST /api/login {username, password}
    S->>D: SELECT user WHERE username = ?
    D->>S: Return user data (with session_expires_at)
    S->>S: Verify password with bcrypt
    
    alt Session still valid
        S->>S: Keep existing expiresAt
        Note over S: Timer continues! ✓
    else Session expired or null
        S->>S: Create new expiresAt = now + 1 minute
        S->>D: UPDATE session_expires_at
        Note over S: New session starts
    end
    
    S->>S: Calculate remainingTime = expiresAt - now
    S->>C: Set cookies with remainingTime
    S->>F: Return {username, expiresAt}
    F->>U: Redirect to /dashboard
```

**Key Logic - The "Don't Reset Timer" Feature:**

```javascript
let expiresAt = user.session_expires_at; // Get from database

// Check if session has expired or doesn't exist
if (!expiresAt || Date.now() > expiresAt) {
  // Create NEW session (timer resets)
  expiresAt = Date.now() + COOKIE_MAX_AGE;
  // Update database
} else {
  // Session still valid - use EXISTING expiration (timer continues!)
}

const remainingTime = expiresAt - Date.now();
// Set cookie with remaining time, not full time!
```

**Example:**
- User signs up at 12:00:00 → Session expires at 12:01:00
- User logs out at 12:00:20
- User logs in at 12:00:30 → Timer shows 00:30 (not 01:00!)
- Session still expires at 12:01:00 (original time)

---

### 3. Session Verification Flow

```mermaid
sequenceDiagram
    participant B as Browser
    participant S as Server
    participant C as Cookies

    B->>S: GET /api/verify (with cookies)
    S->>C: Read authToken (signed cookie)
    S->>C: Read expiresAt cookie
    
    alt Cookies exist and valid
        S->>S: Check if Date.now() > expiresAt
        alt Not expired
            S->>B: 200 OK {authenticated: true, username, expiresAt}
        else Expired
            S->>C: Clear all cookies
            S->>B: 401 Unauthorized {error: 'Session expired'}
        end
    else No cookies
        S->>B: 401 Unauthorized {error: 'Not authenticated'}
    end
```

---

## Session Management

### Cookie Configuration

```javascript
const COOKIE_MAX_AGE = 60000; // 1 minute = 60000ms for testing
// const COOKIE_MAX_AGE = 1296000000; // 15 days for production

// Three cookies are set:
res.cookie('authToken', user.id, {
  maxAge: COOKIE_MAX_AGE,
  httpOnly: true,        // Cannot be accessed by JavaScript (security)
  sameSite: 'lax',       // CSRF protection
  signed: true           // Signed with secret (tamper protection)
});

res.cookie('username', user.username, {
  maxAge: COOKIE_MAX_AGE,
  httpOnly: false,       // Can be read by JS (for display)
  sameSite: 'lax'
});

res.cookie('expiresAt', expiresAt.toString(), {
  maxAge: COOKIE_MAX_AGE,
  httpOnly: false,       // Can be read by JS (for countdown)
  sameSite: 'lax'
});
```

### Countdown Timer Logic

```mermaid
flowchart TD
    A[Dashboard Loads] --> B[Call /api/verify]
    B --> C{Authenticated?}
    C -->|No| D[Redirect to Login]
    C -->|Yes| E[Get expiresAt from response]
    E --> F[Start Countdown Timer]
    F --> G[Update every 1 second]
    G --> H{Time Remaining?}
    H -->|Yes| I[Calculate hours:minutes:seconds]
    I --> J[Display on screen]
    J --> G
    H -->|No| K[Show 00:00:00]
    K --> L[Wait 1 second]
    L --> M[Auto Logout]
    M --> N[Redirect to Login]
```

**JavaScript Code:**
```javascript
function updateTimer() {
  const now = Date.now();
  const remaining = expirationTime - now;
  
  if (remaining <= 0) {
    // Session expired - auto logout
    clearInterval(countdownInterval);
    document.getElementById('timerDisplay').textContent = '00:00:00';
    setTimeout(() => logout(), 1000);
    return;
  }
  
  // Calculate time components
  const seconds = Math.floor((remaining / 1000) % 60);
  const minutes = Math.floor((remaining / 1000 / 60) % 60);
  const hours = Math.floor((remaining / 1000 / 60 / 60) % 24);
  const days = Math.floor(remaining / 1000 / 60 / 60 / 24);
  
  // Display
  let display = days > 0 
    ? `${days}d ${padZero(hours)}:${padZero(minutes)}:${padZero(seconds)}`
    : `${padZero(hours)}:${padZero(minutes)}:${padZero(seconds)}`;
  
  document.getElementById('timerDisplay').textContent = display;
}
```

---

## Code Explanation

### Backend - server.js

#### 1. Setup and Configuration

```javascript
const express = require('express');
const cookieParser = require('cookie-parser');
const bcrypt = require('bcrypt');
const pool = require('./db'); // PostgreSQL connection

const app = express();
const COOKIE_MAX_AGE = 60000; // 1 minute for testing

app.use(express.json()); // Parse JSON requests
app.use(cookieParser(process.env.COOKIE_SECRET)); // Parse and verify cookies
app.use(express.static(path.join(__dirname, '../client'))); // Serve HTML/CSS/JS
```

#### 2. Password Security with Bcrypt

```javascript
// Signup - Hash password
const hashedPassword = await bcrypt.hash(password, 10); // 10 salt rounds

// Login - Verify password
const validPassword = await bcrypt.compare(password, user.password);
```

**Why bcrypt?**
- Slow by design (prevents brute force)
- Includes salt automatically (prevents rainbow table attacks)
- Industry standard for password hashing

#### 3. Database Queries

```javascript
// Insert new user
const result = await pool.query(
  'INSERT INTO users (username, password, session_expires_at) VALUES ($1, $2, $3) RETURNING id, username',
  [username, hashedPassword, expiresAt]
);

// Find user
const result = await pool.query(
  'SELECT * FROM users WHERE username = $1',
  [username]
);

// Update session expiration
await pool.query(
  'UPDATE users SET session_expires_at = $1 WHERE id = $2',
  [expiresAt, user.id]
);
```

**Note**: Uses parameterized queries (`$1`, `$2`) to prevent SQL injection attacks.

---

### Frontend - auth.js

```javascript
// Signup Form Handler
document.getElementById('signupForm').addEventListener('submit', async (e) => {
  e.preventDefault(); // Prevent page reload
  
  const username = document.getElementById('signupUsername').value.trim();
  const password = document.getElementById('signupPassword').value;
  
  // Validate input
  if (username.length < 3) {
    showError('Username must be at least 3 characters');
    return;
  }
  
  try {
    const response = await fetch('/api/signup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include', // Important! Sends/receives cookies
      body: JSON.stringify({ username, password })
    });
    
    const data = await response.json();
    
    if (response.ok) {
      // Success - cookies are automatically stored by browser
      window.location.href = '/dashboard'; // Redirect
    } else {
      // Show error message
      showError(data.error);
    }
  } catch (error) {
    showError('Network error');
  }
});
```

**Key Points:**
- `credentials: 'include'` - Required to send/receive cookies
- `e.preventDefault()` - Stops form from refreshing the page
- Cookies are automatically stored by browser, no manual handling needed

---

### Frontend - dashboard.js

```javascript
// Check authentication on page load
window.addEventListener('DOMContentLoaded', async () => {
  try {
    const response = await fetch('/api/verify', {
      credentials: 'include' // Send cookies
    });
    
    if (!response.ok) {
      // Not authenticated - redirect to login
      window.location.href = '/';
      return;
    }
    
    const data = await response.json();
    
    // Display username
    document.getElementById('usernameDisplay').textContent = data.username;
    
    // Start countdown timer
    expirationTime = data.expiresAt;
    startCountdown();
    
  } catch (error) {
    window.location.href = '/'; // Redirect on error
  }
});
```

---

## How Everything Works Together

### Complete User Journey

```mermaid
graph TD
    A[User Opens http://localhost:3000] --> B{Has Valid Cookies?}
    B -->|No| C[Show Login/Signup Page]
    B -->|Yes| D[Auto-redirect to Dashboard]
    
    C --> E[User Signs Up]
    E --> F[Server: Hash Password]
    F --> G[Server: Store in Database]
    G --> H[Server: Calculate Expiration]
    H --> I[Server: Set Cookies]
    I --> D
    
    D --> J[Dashboard: Verify Session]
    J --> K{Valid?}
    K -->|No| C
    K -->|Yes| L[Show Dashboard with Timer]
    
    L --> M[Timer Updates Every Second]
    M --> N{Time Left?}
    N -->|Yes| M
    N -->|No| O[Auto Logout]
    O --> P[Clear Cookies]
    P --> C
    
    L --> Q[User Clicks Logout]
    Q --> R[Server: Clear Cookies]
    R --> C
    
    C --> S[User Logs In Again]
    S --> T{Session Expired?}
    T -->|Yes| H
    T -->|No| U[Use Existing Expiration]
    U --> V[Set Cookies with Remaining Time]
    V --> D
```

---

### Session Persistence Diagram

```mermaid
timeline
    title Session Timeline - Timer Continues After Logout
    section Signup
        12:00:00 : User signs up
                 : Session expires at 12:01:00
                 : Timer shows 01:00
    section Use
        12:00:20 : Timer shows 00:40
                 : User clicks logout
                 : Cookies cleared
    section Re-login
        12:00:30 : User logs in again
                 : Server checks database
                 : Session still valid (expires 12:01:00)
                 : Timer shows 00:30 (not 01:00!)
    section Expiration
        12:01:00 : Session expires
                 : Auto logout
                 : Must create new session on next login
```

---

## Security Features

### 1. **Password Hashing**
```javascript
bcrypt.hash(password, 10) // Creates salted hash
```
- Passwords never stored in plain text
- Each password has unique salt
- Computationally expensive (slow brute force)

### 2. **HTTP-Only Cookies**
```javascript
httpOnly: true
```
- Cannot be accessed by JavaScript
- Prevents XSS (Cross-Site Scripting) attacks
- Auth token is protected

### 3. **Signed Cookies**
```javascript
signed: true
```
- Server signs cookies with secret key
- Tampering detected automatically
- User cannot modify their user ID

### 4. **SQL Injection Prevention**
```javascript
pool.query('SELECT * FROM users WHERE username = $1', [username])
```
- Parameterized queries
- User input never directly in SQL

### 5. **CORS Protection**
```javascript
sameSite: 'lax'
```
- Cookies only sent to same site
- Prevents CSRF (Cross-Site Request Forgery)

---

## Testing Flow

### Initial Test (1 Minute Session)

```mermaid
sequenceDiagram
    participant T as Tester
    participant B as Browser
    participant S as Server
    participant D as Database

    Note over T,D: Step 1: Sign Up
    T->>B: Open http://localhost:3000
    T->>B: Fill signup form (user: test, pass: test123)
    B->>S: POST /api/signup
    S->>D: INSERT user with expires_at = now + 60000
    S->>B: Set cookies, return success
    B->>T: Show dashboard, timer: 01:00

    Note over T,D: Step 2: Wait 20 seconds
    T->>T: Wait...
    B->>B: Timer updates: 00:40

    Note over T,D: Step 3: Logout
    T->>B: Click logout button
    B->>S: POST /api/logout
    S->>B: Clear cookies
    B->>T: Redirect to login page

    Note over T,D: Step 4: Login again
    T->>B: Fill login form (same user)
    B->>S: POST /api/login
    S->>D: SELECT user (expires_at still 40s away)
    S->>S: Session valid, use existing expires_at
    S->>B: Set cookies with remaining time
    B->>T: Show dashboard, timer: 00:40 ✓

    Note over T,D: Step 5: Wait for expiration
    T->>T: Wait 40 more seconds...
    B->>B: Timer: 00:00
    B->>S: POST /api/logout (auto)
    B->>T: Redirect to login
```

---

## Switching to 15-Day Sessions

After testing, change in `server/server.js`:

```javascript
// FROM:
const COOKIE_MAX_AGE = 60000; // 1 minute

// TO:
const COOKIE_MAX_AGE = 1296000000; // 15 days
```

**Calculation:**
```
15 days × 24 hours × 60 minutes × 60 seconds × 1000 milliseconds
= 1,296,000,000 milliseconds
```

Then restart server. New signups/logins will have 15-day sessions!

---

## Summary

### What We Built
✅ User authentication with signup/login  
✅ Password hashing with bcrypt  
✅ Cookie-based sessions  
✅ PostgreSQL database for user storage  
✅ Session expiration tracking  
✅ Live countdown timer  
✅ Auto-logout on expiration  
✅ **Session timer continues after logout/login** (doesn't reset)  

### Key Technologies
- **Express.js** - Web server and API
- **PostgreSQL** - User data storage
- **bcrypt** - Password hashing
- **Cookies** - Session management
- **Vanilla JS** - Frontend logic (no frameworks)

### How Session Persistence Works
1. Expiration time stored in **database** (not just cookies)
2. On login, server checks if session still valid
3. If valid, uses **existing expiration** time
4. Cookies set with **remaining time**, not full time
5. Timer continues from where it left off

---

## Environment Variables (.env)

```env
PORT=3000                    # Server port
DB_USER=postgres             # PostgreSQL username
DB_HOST=localhost            # Database host
DB_NAME=token_auth_db        # Database name
DB_PASSWORD=your_password    # Your PostgreSQL password
DB_PORT=5432                 # PostgreSQL default port
COOKIE_SECRET=random_string  # For signing cookies (change in production!)
```

---

## API Endpoints Reference

| Method | Endpoint | Description | Request Body | Response |
|--------|----------|-------------|--------------|----------|
| POST | `/api/signup` | Create new user | `{username, password}` | `{message, username, expiresAt}` |
| POST | `/api/login` | Authenticate user | `{username, password}` | `{message, username, expiresAt}` |
| GET | `/api/verify` | Check if authenticated | None (uses cookies) | `{authenticated, username, expiresAt}` |
| POST | `/api/logout` | End session | None | `{message}` |
| GET | `/` | Serve login page | None | HTML |
| GET | `/dashboard` | Serve dashboard | None | HTML |

---

## File Responsibilities

| File | Purpose |
|------|---------|
| `server.js` | Main server, API endpoints, authentication logic |
| `db.js` | PostgreSQL connection, table creation, migrations |
| `index.html` | Login/Signup UI |
| `dashboard.html` | Protected page with timer |
| `auth.js` | Handle login/signup forms, API calls |
| `dashboard.js` | Session verification, countdown timer, auto-logout |
| `styles.css` | Clean, minimal styling |
| `.env` | Environment variables (passwords, secrets) |
| `package.json` | Node.js dependencies |

---

## Troubleshooting

**Session timer resets on login?**
- Check database has `session_expires_at` column
- Verify login logic uses existing `expiresAt` when valid

**Can't connect to database?**
- Check PostgreSQL is running: `Get-Service | Where-Object {$_.Name -like "*postgres*"}`
- Verify `.env` file has correct password
- Ensure database `token_auth_db` exists

**Cookies not being set?**
- Check `credentials: 'include'` in fetch requests
- Verify browser allows cookies
- Check server CORS settings

**Password incorrect even when correct?**
- bcrypt hashing issue
- Make sure you're comparing `bcrypt.compare(plainPassword, hashedPassword)`

---

## Future Improvements

- [ ] Use HTTPS in production (secure cookie transmission)
- [ ] Add "Remember Me" checkbox (extend session)
- [ ] Email verification
- [ ] Password reset functionality
- [ ] Rate limiting (prevent brute force)
- [ ] JWT tokens instead of simple cookies
- [ ] Refresh tokens for automatic session renewal
- [ ] User profile page
- [ ] Session management (view all active sessions)

---

**End of Documentation** 🎉

