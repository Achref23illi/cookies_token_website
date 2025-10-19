-- Token Authentication Database Setup
-- Run this file if you want to manually create the database and table
-- Otherwise, the server will create the table automatically

-- Create database (run this separately if needed)
-- CREATE DATABASE token_auth_db;

-- Connect to the database first: \c token_auth_db

-- Create users table
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  username VARCHAR(50) UNIQUE NOT NULL,
  password VARCHAR(255) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Verify table creation
SELECT * FROM users;

