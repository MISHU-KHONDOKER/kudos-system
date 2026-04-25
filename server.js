const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const path = require('path');
const { initDB, getUsers, createKudos, getKudos, hideKudos, unhideKudos, deleteKudos, getHiddenKudos } = require('./database');
const { authenticateToken, authorizeAdmin, generateToken, hashPassword, comparePassword } = require('./auth');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(helmet());
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// Rate limiting for kudos submission
const kudosLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 10, // 10 requests per minute per user
  message: { error: 'Too many kudos submitted. Please wait a moment.' }
});

// Initialize database
initDB();

// ------------------- Public endpoints -------------------
app.get('/api/kudos', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 20;
    const offset = parseInt(req.query.offset) || 0;
    const kudos = await getKudos(limit, offset, false); // false = only visible
    res.json(kudos);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch kudos' });
  }
});

// ------------------- Authenticated endpoints -------------------
app.post('/api/kudos', authenticateToken, kudosLimiter, async (req, res) => {
  const { receiver_id, message } = req.body;
  const giver_id = req.user.id;

  if (!receiver_id || !message) {
    return res.status(400).json({ error: 'Receiver and message are required' });
  }
  if (message.length > 500) {
    return res.status(400).json({ error: 'Message must be 500 characters or less' });
  }
  if (message.trim() === '') {
    return res.status(400).json({ error: 'Message cannot be empty' });
  }

  try {
    const newKudos = await createKudos(giver_id, receiver_id, message);
    res.status(201).json(newKudos);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to create kudos' });
  }
});

app.get('/api/users', authenticateToken, async (req, res) => {
  try {
    const users = await getUsers(req.user.id); // exclude self
    res.json(users);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch users' });
  }
});

// ------------------- Admin endpoints -------------------
app.get('/api/admin/kudos/hidden', authenticateToken, authorizeAdmin, async (req, res) => {
  try {
    const hiddenKudos = await getHiddenKudos();
    res.json(hiddenKudos);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch hidden kudos' });
  }
});

app.put('/api/kudos/:id/hide', authenticateToken, authorizeAdmin, async (req, res) => {
  const { id } = req.params;
  const { reason } = req.body;
  if (!reason) return res.status(400).json({ error: 'Reason required for hiding' });
  try {
    await hideKudos(id, req.user.id, reason);
    res.json({ message: 'Kudos hidden' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to hide kudos' });
  }
});

app.put('/api/kudos/:id/unhide', authenticateToken, authorizeAdmin, async (req, res) => {
  const { id } = req.params;
  try {
    await unhideKudos(id, req.user.id);
    res.json({ message: 'Kudos unhidden' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to unhide kudos' });
  }
});

app.delete('/api/kudos/:id', authenticateToken, authorizeAdmin, async (req, res) => {
  const { id } = req.params;
  const { reason } = req.body;
  if (!reason) return res.status(400).json({ error: 'Reason required for deletion' });
  try {
    await deleteKudos(id, req.user.id, reason);
    res.json({ message: 'Kudos deleted permanently' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to delete kudos' });
  }
});

// Simple login endpoint for demo (in production, use proper OAuth)
app.post('/api/login', async (req, res) => {
  const { email, password } = req.body;
  // For demo, we have pre-seeded users. In real app, verify against DB with bcrypt.
  const users = await getUsers(null); // get all users
  const user = users.find(u => u.email === email);
  if (!user) return res.status(401).json({ error: 'Invalid credentials' });
  // In real app, compare hashed password. Here we use a simple check for demo.
  if (password !== 'password123') return res.status(401).json({ error: 'Invalid credentials' });
  const token = generateToken({ id: user.id, email: user.email, role: user.role });
  res.json({ token, user: { id: user.id, name: user.name, role: user.role } });
});

// Start server
app.listen(PORT, () => {
  console.log(`Kudos server running on http://localhost:${PORT}`);
});