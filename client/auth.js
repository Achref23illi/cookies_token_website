// Check if user is already authenticated
window.addEventListener('DOMContentLoaded', async () => {
  try {
    const response = await fetch('/api/verify', {
      credentials: 'include'
    });
    
    if (response.ok) {
      // User is authenticated, redirect to dashboard
      window.location.href = '/dashboard';
    }
  } catch (error) {
    console.error('Verification error:', error);
  }
});

// Handle Login Form
document.getElementById('loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  
  const username = document.getElementById('loginUsername').value.trim();
  const password = document.getElementById('loginPassword').value;
  const errorDiv = document.getElementById('loginError');
  
  errorDiv.classList.remove('show');
  errorDiv.textContent = '';
  
  try {
    const response = await fetch('/api/login', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      credentials: 'include',
      body: JSON.stringify({ username, password })
    });
    
    const data = await response.json();
    
    if (response.ok) {
      // Login successful, redirect to dashboard
      window.location.href = '/dashboard';
    } else {
      // Show error message
      errorDiv.textContent = data.error || 'Login failed';
      errorDiv.classList.add('show');
    }
  } catch (error) {
    console.error('Login error:', error);
    errorDiv.textContent = 'Network error. Please try again.';
    errorDiv.classList.add('show');
  }
});

// Handle Signup Form
document.getElementById('signupForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  
  const username = document.getElementById('signupUsername').value.trim();
  const password = document.getElementById('signupPassword').value;
  const errorDiv = document.getElementById('signupError');
  
  errorDiv.classList.remove('show');
  errorDiv.textContent = '';
  
  if (username.length < 3) {
    errorDiv.textContent = 'Username must be at least 3 characters';
    errorDiv.classList.add('show');
    return;
  }
  
  if (password.length < 6) {
    errorDiv.textContent = 'Password must be at least 6 characters';
    errorDiv.classList.add('show');
    return;
  }
  
  try {
    const response = await fetch('/api/signup', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      credentials: 'include',
      body: JSON.stringify({ username, password })
    });
    
    const data = await response.json();
    
    if (response.ok) {
      // Signup successful, redirect to dashboard
      window.location.href = '/dashboard';
    } else {
      // Show error message
      errorDiv.textContent = data.error || 'Signup failed';
      errorDiv.classList.add('show');
    }
  } catch (error) {
    console.error('Signup error:', error);
    errorDiv.textContent = 'Network error. Please try again.';
    errorDiv.classList.add('show');
  }
});

