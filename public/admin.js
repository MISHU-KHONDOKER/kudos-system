let token = null;
let currentUser = null;

const API_BASE = '/api';
const hiddenFeedDiv = document.getElementById('hidden-feed');
const logoutBtn = document.getElementById('logout-btn');
const userNameSpan = document.getElementById('user-name');

async function fetchWithAuth(url, options = {}) {
  if (!options.headers) options.headers = {};
  options.headers['Authorization'] = `Bearer ${token}`;
  const res = await fetch(url, options);
  if (res.status === 401 || res.status === 403) {
    logout();
    throw new Error('Unauthorized');
  }
  return res;
}

async function loadHiddenKudos() {
  try {
    const res = await fetchWithAuth(`${API_BASE}/admin/kudos/hidden`);
    const data = await res.json();
    hiddenFeedDiv.innerHTML = '';
    if (data.length === 0) {
      hiddenFeedDiv.innerHTML = '<p>No hidden kudos.</p>';
      return;
    }
    data.forEach(kudo => {
      const card = document.createElement('div');
      card.className = 'kudo-card';
      card.dataset.id = kudo.id;
      card.innerHTML = `
        <div class="kudo-message"><strong>${escapeHtml(kudo.giver_name)} → ${escapeHtml(kudo.receiver_name)}</strong><br>${escapeHtml(kudo.message)}</div>
        <div class="kudo-meta">Posted: ${new Date(kudo.created_at).toLocaleString()}<br>
        Moderated by: ${kudo.moderator_name || 'Unknown'} on ${new Date(kudo.moderated_at).toLocaleString()}<br>
        Reason: ${escapeHtml(kudo.moderated_reason)}</div>
        <div class="admin-actions">
          <button class="unhide-btn">Unhide</button>
          <button class="delete-btn">Delete Permanently</button>
        </div>
      `;
      card.querySelector('.unhide-btn').addEventListener('click', () => unhideKudos(kudo.id));
      card.querySelector('.delete-btn').addEventListener('click', () => deleteKudos(kudo.id));
      hiddenFeedDiv.appendChild(card);
    });
  } catch (err) {
    console.error(err);
    hiddenFeedDiv.innerHTML = '<p class="error">Failed to load hidden kudos.</p>';
  }
}

async function unhideKudos(kudoId) {
  const reason = prompt('Optional reason for unhiding:');
  try {
    const res = await fetchWithAuth(`${API_BASE}/kudos/${kudoId}/unhide`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason: reason || 'Unhidden by admin' })
    });
    if (res.ok) {
      loadHiddenKudos();
    } else {
      alert('Failed to unhide');
    }
  } catch (err) {
    alert('Error');
  }
}

async function deleteKudos(kudoId) {
  const reason = prompt('Reason for permanent deletion:');
  if (!reason) return;
  try {
    const res = await fetchWithAuth(`${API_BASE}/kudos/${kudoId}`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason })
    });
    if (res.ok) {
      loadHiddenKudos();
    } else {
      alert('Failed to delete');
    }
  } catch (err) {
    alert('Error');
  }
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

function logout() {
  localStorage.removeItem('kudos_token');
  localStorage.removeItem('kudos_user');
  window.location.href = '/';
}

function initAdmin() {
  const savedToken = localStorage.getItem('kudos_token');
  const savedUser = localStorage.getItem('kudos_user');
  if (!savedToken || !savedUser) {
    window.location.href = '/';
    return;
  }
  token = savedToken;
  currentUser = JSON.parse(savedUser);
  if (currentUser.role !== 'admin') {
    window.location.href = '/';
    return;
  }
  userNameSpan.textContent = currentUser.name;
  loadHiddenKudos();
  logoutBtn.addEventListener('click', logout);
}

initAdmin();