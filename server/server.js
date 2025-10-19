const express = require('express');
const cookieParser = require('cookie-parser');
const cors = require('cors');
const bcrypt = require('bcrypt');
const path = require('path');
const pool = require('./db');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// Cookie configuration - Set to 1 minute for testing, change to 15 days for production
const COOKIE_MAX_AGE = 60000; // 1 minute = 60000ms
// const COOKIE_MAX_AGE = 1296000000; // 15 days = 1296000000ms

// Middleware
app.use(cors({
  origin: 'http://localhost:3000',
  credentials: true
}));
app.use(express.json());
app.use(cookieParser(process.env.COOKIE_SECRET));
app.use(express.static(path.join(__dirname, '../client')));

// Signup endpoint
app.post('/api/signup', async (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password are required' });
  }

  if (password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters' });
  }

  try {
    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);
    
    // Create new session expiration time
    const expiresAt = Date.now() + COOKIE_MAX_AGE;

    // Insert user into database with session expiration
    const result = await pool.query(
      'INSERT INTO users (username, password, session_expires_at) VALUES ($1, $2, $3) RETURNING id, username, created_at',
      [username, hashedPassword, expiresAt]
    );

    const user = result.rows[0];

    // Set cookie with expiration
    res.cookie('authToken', user.id, {
      maxAge: COOKIE_MAX_AGE,
      httpOnly: true,
      sameSite: 'lax',
      signed: true
    });

    res.cookie('username', user.username, {
      maxAge: COOKIE_MAX_AGE,
      httpOnly: false,
      sameSite: 'lax'
    });

    res.cookie('expiresAt', expiresAt.toString(), {
      maxAge: COOKIE_MAX_AGE,
      httpOnly: false,
      sameSite: 'lax'
    });

    res.status(201).json({
      message: 'User created successfully',
      username: user.username,
      expiresAt
    });

  } catch (error) {
    if (error.code === '23505') { // Unique violation
      return res.status(409).json({ error: 'Username already exists' });
    }
    console.error('Signup error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Login endpoint
app.post('/api/login', async (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password are required' });
  }

  try {
    // Find user
    const result = await pool.query(
      'SELECT * FROM users WHERE username = $1',
      [username]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({ error: 'Invalid username or password' });
    }

    const user = result.rows[0];

    // Verify password
    const validPassword = await bcrypt.compare(password, user.password);
    
    if (!validPassword) {
      return res.status(401).json({ error: 'Invalid username or password' });
    }

    let expiresAt = user.session_expires_at;
    
    // Check if session has expired or doesn't exist
    if (!expiresAt || Date.now() > expiresAt) {
      // Create new session
      expiresAt = Date.now() + COOKIE_MAX_AGE;
      
      // Update session expiration in database
      await pool.query(
        'UPDATE users SET session_expires_at = $1 WHERE id = $2',
        [expiresAt, user.id]
      );
    }
    // If session is still valid, keep the existing expiration time

    const remainingTime = expiresAt - Date.now();

    // Set cookie with remaining time
    res.cookie('authToken', user.id, {
      maxAge: remainingTime,
      httpOnly: true,
      sameSite: 'lax',
      signed: true
    });

    res.cookie('username', user.username, {
      maxAge: remainingTime,
      httpOnly: false,
      sameSite: 'lax'
    });

    res.cookie('expiresAt', expiresAt.toString(), {
      maxAge: remainingTime,
      httpOnly: false,
      sameSite: 'lax'
    });

    res.json({
      message: 'Login successful',
      username: user.username,
      expiresAt
    });

  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Verify endpoint
app.get('/api/verify', (req, res) => {
  const authToken = req.signedCookies.authToken;
  const username = req.cookies.username;
  const expiresAt = req.cookies.expiresAt;

  if (!authToken || !expiresAt) {
    return res.status(401).json({ error: 'Not authenticated' });
  }

  // Check if token has expired
  if (Date.now() > parseInt(expiresAt)) {
    res.clearCookie('authToken');
    res.clearCookie('username');
    res.clearCookie('expiresAt');
    return res.status(401).json({ error: 'Session expired' });
  }

  res.json({
    authenticated: true,
    username,
    expiresAt: parseInt(expiresAt)
  });
});

// Logout endpoint
app.post('/api/logout', (req, res) => {
  res.clearCookie('authToken');
  res.clearCookie('username');
  res.clearCookie('expiresAt');
  res.json({ message: 'Logged out successfully' });
});

// Serve HTML files
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '../client/index.html'));
});

app.get('/dashboard', (req, res) => {
  res.sendFile(path.join(__dirname, '../client/dashboard.html'));
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});

