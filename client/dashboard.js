let countdownInterval;
let expirationTime;

// Check authentication and load session info
window.addEventListener('DOMContentLoaded', async () => {
  try {
    const response = await fetch('/api/verify', {
      credentials: 'include'
    });
    
    if (!response.ok) {
      // Not authenticated, redirect to login
      window.location.href = '/';
      return;
    }
    
    const data = await response.json();
    
    // Display username
    document.getElementById('usernameDisplay').textContent = data.username;
    
    // Store expiration time
    expirationTime = data.expiresAt;
    
    // Display expiration time
    const expirationDate = new Date(expirationTime);
    document.getElementById('expiresAtDisplay').textContent = expirationDate.toLocaleString();
    
    // Start countdown timer
    startCountdown();
    
  } catch (error) {
    console.error('Verification error:', error);
    window.location.href = '/';
  }
});

// Countdown Timer
function startCountdown() {
  updateTimer();
  
  countdownInterval = setInterval(() => {
    updateTimer();
  }, 1000);
}

function updateTimer() {
  const now = Date.now();
  const remaining = expirationTime - now;
  
  if (remaining <= 0) {
    // Session expired
    clearInterval(countdownInterval);
    document.getElementById('timerDisplay').textContent = '00:00:00';
    document.getElementById('statusDisplay').textContent = 'EXPIRED';
    document.getElementById('statusDisplay').style.color = '#c33';
    
    // Auto logout
    setTimeout(() => {
      logout();
    }, 1000);
    return;
  }
  
  // Calculate time components
  const seconds = Math.floor((remaining / 1000) % 60);
  const minutes = Math.floor((remaining / 1000 / 60) % 60);
  const hours = Math.floor((remaining / 1000 / 60 / 60) % 24);
  const days = Math.floor(remaining / 1000 / 60 / 60 / 24);
  
  // Format display
  let display = '';
  if (days > 0) {
    display = `${days}d ${padZero(hours)}:${padZero(minutes)}:${padZero(seconds)}`;
  } else {
    display = `${padZero(hours)}:${padZero(minutes)}:${padZero(seconds)}`;
  }
  
  document.getElementById('timerDisplay').textContent = display;
}

function padZero(num) {
  return num.toString().padStart(2, '0');
}

// Logout Handler
document.getElementById('logoutBtn').addEventListener('click', logout);

async function logout() {
  try {
    await fetch('/api/logout', {
      method: 'POST',
      credentials: 'include'
    });
  } catch (error) {
    console.error('Logout error:', error);
  } finally {
    clearInterval(countdownInterval);
    window.location.href = '/';
  }
}

