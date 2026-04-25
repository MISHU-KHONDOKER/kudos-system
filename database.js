const fs = require('fs').promises;
const path = require('path');

const DATA_FILE = path.join(__dirname, 'kudos.json');

// Helper to read data file
async function readData() {
  try {
    const data = await fs.readFile(DATA_FILE, 'utf8');
    return JSON.parse(data);
  } catch (err) {
    // If file doesn't exist, return initial structure
    return { users: [], kudos: [], nextUserId: 1, nextKudosId: 1 };
  }
}

async function writeData(data) {
  await fs.writeFile(DATA_FILE, JSON.stringify(data, null, 2));
}

// Initialize with demo users if empty
async function initDB() {
  const data = await readData();
  if (data.users.length === 0) {
    // Demo users (passwords are plain for demo – in production use bcrypt)
    data.users = [
      { id: 1, name: 'Alice Johnson', email: 'alice@example.com', password: 'password123', role: 'admin' },
      { id: 2, name: 'Bob Smith', email: 'bob@example.com', password: 'password123', role: 'user' },
      { id: 3, name: 'Carol Davis', email: 'carol@example.com', password: 'password123', role: 'user' },
      { id: 4, name: 'Admin User', email: 'admin@example.com', password: 'password123', role: 'admin' }
    ];
    data.nextUserId = 5;
    data.kudos = [];
    data.nextKudosId = 1;
    await writeData(data);
  }
  console.log('Database initialized (JSON file)');
}

async function getUsers(excludeId = null) {
  const data = await readData();
  let users = data.users.map(u => ({ id: u.id, name: u.name, email: u.email, role: u.role }));
  if (excludeId) {
    users = users.filter(u => u.id !== excludeId);
  }
  return users;
}

async function createKudos(giverId, receiverId, message) {
  const data = await readData();
  const newId = data.nextKudosId++;
  const newKudos = {
    id: newId,
    giver_id: giverId,
    receiver_id: receiverId,
    message: message,
    created_at: new Date().toISOString(),
    is_visible: true,
    moderated_by: null,
    moderated_at: null,
    moderated_reason: null,
    moderation_action: null
  };
  data.kudos.push(newKudos);
  await writeData(data);

  // Return enriched object with names
  const giver = data.users.find(u => u.id === giverId);
  const receiver = data.users.find(u => u.id === receiverId);
  return {
    id: newId,
    message,
    created_at: newKudos.created_at,
    giver_id: giverId,
    giver_name: giver.name,
    receiver_id: receiverId,
    receiver_name: receiver.name
  };
}

async function getKudos(limit = 20, offset = 0, includeHidden = false) {
  const data = await readData();
  let filtered = data.kudos.filter(k => includeHidden ? true : k.is_visible === true);
  filtered.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  const paginated = filtered.slice(offset, offset + limit);
  // Attach names
  const result = paginated.map(k => {
    const giver = data.users.find(u => u.id === k.giver_id);
    const receiver = data.users.find(u => u.id === k.receiver_id);
    return {
      id: k.id,
      message: k.message,
      created_at: k.created_at,
      giver_id: k.giver_id,
      giver_name: giver ? giver.name : 'Unknown',
      receiver_id: k.receiver_id,
      receiver_name: receiver ? receiver.name : 'Unknown'
    };
  });
  return result;
}

async function getHiddenKudos() {
  const data = await readData();
  const hidden = data.kudos.filter(k => k.is_visible === false);
  hidden.sort((a, b) => new Date(b.moderated_at) - new Date(a.moderated_at));
  const result = hidden.map(k => {
    const giver = data.users.find(u => u.id === k.giver_id);
    const receiver = data.users.find(u => u.id === k.receiver_id);
    const moderator = data.users.find(u => u.id === k.moderated_by);
    return {
      id: k.id,
      message: k.message,
      created_at: k.created_at,
      giver_name: giver ? giver.name : 'Unknown',
      receiver_name: receiver ? receiver.name : 'Unknown',
      moderated_by: moderator ? moderator.id : null,
      moderator_name: moderator ? moderator.name : 'Unknown',
      moderated_at: k.moderated_at,
      moderated_reason: k.moderated_reason,
      moderation_action: k.moderation_action
    };
  });
  return result;
}

async function hideKudos(kudoId, adminId, reason) {
  const data = await readData();
  const kudo = data.kudos.find(k => k.id === kudoId);
  if (kudo) {
    kudo.is_visible = false;
    kudo.moderated_by = adminId;
    kudo.moderated_at = new Date().toISOString();
    kudo.moderated_reason = reason;
    kudo.moderation_action = 'hide';
    await writeData(data);
  }
}

async function unhideKudos(kudoId, adminId) {
  const data = await readData();
  const kudo = data.kudos.find(k => k.id === kudoId);
  if (kudo) {
    kudo.is_visible = true;
    kudo.moderated_by = adminId;
    kudo.moderated_at = new Date().toISOString();
    kudo.moderated_reason = null;
    kudo.moderation_action = 'unhide';
    await writeData(data);
  }
}

async function deleteKudos(kudoId, adminId, reason) {
  const data = await readData();
  // For audit, we can log deletion but we just remove it
  data.kudos = data.kudos.filter(k => k.id !== kudoId);
  await writeData(data);
  // You could also store deletion in a separate audit file if needed.
}

module.exports = {
  initDB,
  getUsers,
  createKudos,
  getKudos,
  hideKudos,
  unhideKudos,
  deleteKudos,
  getHiddenKudos
};