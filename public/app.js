// Global state
let token = null;
let currentUser = null;
let offset = 0;
let loading = false;
let hasMore = true;

const API_BASE = '/api';

// DOM elements
const loginForm = document.getElementById('login-form');
const kudosForm = document.getElementById('kudos-form');
const receiverSelect = document.getElementById('receiver-select');
const messageInput = document.getElementById('message');
const charCount = document.querySelector('.char-count');
const feedDiv = document.getElementById('kudos-feed');
const loadMoreBtn = document.getElementById('load-more');
const userNameSpan = document.getElementById('user-name');
const logoutBtn = document.getElementById('logout-btn');
const adminLink = document.getElementById('admin-link');

// Helper: fetch with auth
async function fetchWithAuth(url, options = {}) {
  if (!options.headers) options.headers = {};
  options.headers['Authorization'] = `Bearer ${token}`;
  const res = await fetch(url, options);
  if (res.status === 401 || res.status === 403) {
    logout();
    throw new Error('Session expired');
  }
  return res;
}

// Load users for dropdown
async function loadUsers() {
  try {
    const res = await fetchWithAuth(`${API_BASE}/users`);
    const users = await res.json();
    receiverSelect.innerHTML = '<option value="">Select a colleague...</option>';
    users.forEach(user => {
      const option = document.createElement('option');
      option.value = user.id;
      option.textContent = user.name;
      receiverSelect.appendChild(option);
    });
  } catch (err) {
    console.error('Failed to load users', err);
  }
}

// Load kudos feed
async function loadKudos(reset = true) {
  if (loading) return;
  loading = true;
  if (reset) {
    offset = 0;
    feedDiv.innerHTML = '';
    hasMore = true;
    loadMoreBtn.style.display = 'none';
  }
  try {
    const res = await fetch(`${API_BASE}/kudos?limit=5&offset=${offset}`);
    const data = await res.json();
    if (data.length === 0) {
      hasMore = false;
      if (reset && feedDiv.innerHTML === '') feedDiv.innerHTML = '<p>No kudos yet. Be the first to give one!</p>';
    } else {
      // For authenticated users, we still use public feed (only visible kudos)
      data.forEach(kudo => appendKudoCard(kudo));
      offset += data.length;
      if (data.length < 5) hasMore = false;
    }
    if (hasMore && !reset) loadMoreBtn.style.display = 'block';
    else loadMoreBtn.style.display = 'none';
  } catch (err) {
    console.error('Failed to load feed', err);
  } finally {
    loading = false;
  }
}

function appendKudoCard(kudo) {
  const card = document.createElement('div');
  card.className = 'kudo-card';
  card.innerHTML = `
    <div class="kudo-message">${escapeHtml(kudo.message)}</div>
    <div class="kudo-meta">${escapeHtml(kudo.giver_name)} → ${escapeHtml(kudo.receiver_name)} • ${new Date(kudo.created_at).toLocaleString()}</div>
  `;
  feedDiv.appendChild(card);
}

function escapeHtml(str) {
  if (!str) return '';
  return str.replace(/[&<>]/g, function(m) {
    if (m === '&') return '&amp;';
    if (m === '<') return '&lt;';
    if (m === '>') return '&gt;';
    return m;
  });
}

// Submit kudos
async function submitKudos(event) {
  event.preventDefault();
  const receiverId = receiverSelect.value;
  const message = messageInput.value.trim();
  if (!receiverId) {
    showFormError('Please select a colleague');
    return;
  }
  if (!message) {
    showFormError('Message cannot be empty');
    return;
  }
  if (message.length > 500) {
    showFormError('Message is too long (max 500 characters)');
    return;
  }

  try {
    const res = await fetchWithAuth(`${API_BASE}/kudos`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ receiver_id: receiverId, message })
    });
    if (res.ok) {
      messageInput.value = '';
      updateCharCount();
      showFormError(''); // clear error
      // Reload feed to show new kudo at top
      loadKudos(true);
      // Optionally reset offset
    } else {
      const err = await res.json();
      showFormError(err.error || 'Submission failed');
    }
  } catch (err) {
    showFormError('Network error. Please try again.');
  }
}

function showFormError(msg) {
  const errorDiv = document.getElementById('form-error');
  errorDiv.textContent = msg;
}

function updateCharCount() {
  const len = messageInput.value.length;
  charCount.textContent = `${len} / 500`;
}

// Authentication (simplified login popup or form)
function showLogin() {
  const email = prompt('Enter your email (alice@example.com, bob@example.com, carol@example.com, admin@example.com)');
  if (!email) return;
  const password = prompt('Enter password (password123)');
  login(email, password);
}

async function login(email, password) {
  try {
    const res = await fetch(`${API_BASE}/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password })
    });
    if (res.ok) {
      const data = await res.json();
      token = data.token;
      currentUser = data.user;
      localStorage.setItem('kudos_token', token);
      localStorage.setItem('kudos_user', JSON.stringify(currentUser));
      initApp();
    } else {
      alert('Login failed. Try alice@example.com / password123');
    }
  } catch (err) {
    alert('Login error');
  }
}

function logout() {
  localStorage.removeItem('kudos_token');
  localStorage.removeItem('kudos_user');
  token = null;
  currentUser = null;
  location.reload();
}

function initApp() {
  if (!token || !currentUser) {
    // Check localStorage
    const savedToken = localStorage.getItem('kudos_token');
    const savedUser = localStorage.getItem('kudos_user');
    if (savedToken && savedUser) {
      token = savedToken;
      currentUser = JSON.parse(savedUser);
    } else {
      showLogin();
      return;
    }
  }
  userNameSpan.textContent = currentUser.name;
  if (currentUser.role === 'admin') {
    adminLink.style.display = 'inline-block';
  }
  loadUsers();
  loadKudos(true);
  kudosForm.addEventListener('submit', submitKudos);
  messageInput.addEventListener('input', updateCharCount);
  loadMoreBtn.addEventListener('click', () => loadKudos(false));
  logoutBtn.addEventListener('click', logout);
  updateCharCount();
}

// Start
initApp();