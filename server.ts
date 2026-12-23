import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express, { NextFunction, Request, Response } from 'express';
import { WebSocket, WebSocketServer } from 'ws';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const JWT_SECRET = process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex');
const TOKEN_TTL_SECONDS = 60 * 60 * 24;

type EquipmentStatus = 'Available' | 'In Use' | 'Maintenance' | 'Retired';
const ALLOWED_STATUSES: EquipmentStatus[] = ['Available', 'In Use', 'Maintenance', 'Retired'];

interface EquipmentRecord {
  id: number;
  asset_code: string;
  name: string;
  type: string;
  status: EquipmentStatus;
  location: string;
  notes: string;
  updated_by: string;
  created_at: string;
  updated_at: string;
}

interface ActivityRecord {
  id: number;
  equipment_id: number | null;
  equipment_name: string;
  action: 'created' | 'updated' | 'status_changed' | 'deleted';
  details: string;
  actor: string;
  timestamp: string;
}

interface EquipmentCounts {
  total: number;
  available: number;
  in_use: number;
  maintenance: number;
  retired: number;
}

interface UserRecord {
  id: number;
  name: string;
  email: string;
  password_hash: string;
  password_salt: string;
  created_at: string;
}

interface AuthenticatedRequest extends Request {
  user?: {
    id: number;
    name: string;
    email: string;
  };
}

const now = Date.now();
const hoursAgo = (h: number) => new Date(now - h * 3600 * 1000).toISOString();

let nextEquipmentId = 7;
let nextUserId = 1;
let nextActivityId = 5;

const users: UserRecord[] = [];

const equipmentList: EquipmentRecord[] = [
  {
    id: 1,
    asset_code: 'EQ-1001',
    name: 'Rigol DS1054Z Oscilloscope',
    type: 'Oscilloscope',
    status: 'Available',
    location: 'Electronics Bench A',
    notes: '4-channel 50 MHz scope with standard probe set.',
    updated_by: 'System',
    created_at: hoursAgo(96),
    updated_at: hoursAgo(4),
  },
  {
    id: 2,
    asset_code: 'EQ-1002',
    name: 'MacBook Pro 14-inch (M3)',
    type: 'Laptop',
    status: 'In Use',
    location: 'QA Desk 03',
    notes: 'Assigned for browser compatibility testing.',
    updated_by: 'System',
    created_at: hoursAgo(120),
    updated_at: hoursAgo(2),
  },
  {
    id: 3,
    asset_code: 'EQ-1003',
    name: 'Keysight E36312A Power Supply',
    type: 'Power Supply',
    status: 'Maintenance',
    location: 'Calibration Shelf 2',
    notes: 'Scheduled for annual voltage calibration check.',
    updated_by: 'System',
    created_at: hoursAgo(168),
    updated_at: hoursAgo(8),
  },
  {
    id: 4,
    asset_code: 'EQ-1004',
    name: 'Prusa MK4 3D Printer',
    type: '3D Printer',
    status: 'In Use',
    location: 'Fabrication Corner',
    notes: 'Printing enclosure prototypes in PETG.',
    updated_by: 'System',
    created_at: hoursAgo(150),
    updated_at: hoursAgo(1),
  },
  {
    id: 5,
    asset_code: 'EQ-1005',
    name: 'Fluke 87V Industrial Multimeter',
    type: 'Multimeter',
    status: 'Available',
    location: 'Tool Cabinet B',
    notes: 'Fresh battery installed with silicone test leads.',
    updated_by: 'System',
    created_at: hoursAgo(210),
    updated_at: hoursAgo(14),
  },
  {
    id: 6,
    asset_code: 'EQ-1006',
    name: 'Epson PowerLite X49 Projector',
    type: 'Projector',
    status: 'Retired',
    location: 'Storage Annex',
    notes: 'Replaced by laser display in Conference Room B.',
    updated_by: 'System',
    created_at: hoursAgo(400),
    updated_at: hoursAgo(72),
  },
];

const activityLog: ActivityRecord[] = [
  {
    id: 4,
    equipment_id: 4,
    equipment_name: 'Prusa MK4 3D Printer',
    action: 'status_changed',
    details: 'Status changed from Available to In Use',
    actor: 'System',
    timestamp: hoursAgo(1),
  },
  {
    id: 3,
    equipment_id: 2,
    equipment_name: 'MacBook Pro 14-inch (M3)',
    action: 'status_changed',
    details: 'Status changed from Available to In Use',
    actor: 'System',
    timestamp: hoursAgo(2),
  },
  {
    id: 2,
    equipment_id: 3,
    equipment_name: 'Keysight E36312A Power Supply',
    action: 'status_changed',
    details: 'Status changed from Available to Maintenance',
    actor: 'System',
    timestamp: hoursAgo(8),
  },
  {
    id: 1,
    equipment_id: 6,
    equipment_name: 'Epson PowerLite X49 Projector',
    action: 'status_changed',
    details: 'Marked as Retired after room upgrade',
    actor: 'System',
    timestamp: hoursAgo(72),
  },
];

function hashPassword(password: string, existingSalt?: string): { hash: string; salt: string } {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { hash, salt };
}

function verifyPassword(password: string, salt: string, storedHash: string): boolean {
  const { hash } = hashPassword(password, salt);
  const a = Buffer.from(hash, 'hex');
  const b = Buffer.from(storedHash, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function base64UrlDecode(input: string): string {
  const padded = input
    .replace(/-/g, '+')
    .replace(/_/g, '/')
    .padEnd(Math.ceil(input.length / 4) * 4, '=');
  return Buffer.from(padded, 'base64').toString('utf8');
}

function createJwt(user: { id: number; name: string; email: string }): string {
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const nowSec = Math.floor(Date.now() / 1000);
  const payload = base64UrlEncode(
    JSON.stringify({
      sub: user.id,
      name: user.name,
      email: user.email,
      iat: nowSec,
      exp: nowSec + TOKEN_TTL_SECONDS,
    })
  );
  const unsigned = `${header}.${payload}`;
  const signature = base64UrlEncode(
    crypto.createHmac('sha256', JWT_SECRET).update(unsigned).digest()
  );
  return `${unsigned}.${signature}`;
}

function verifyJwt(token: string): { id: number; name: string; email: string } | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  const [header, payload, signature] = parts;
  const unsigned = `${header}.${payload}`;
  const expectedSig = base64UrlEncode(
    crypto.createHmac('sha256', JWT_SECRET).update(unsigned).digest()
  );

  const sigBuf = Buffer.from(signature);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(base64UrlDecode(payload)) as {
      sub?: unknown;
      name?: unknown;
      email?: unknown;
      exp?: unknown;
    };
    if (typeof parsed.exp !== 'number' || parsed.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    if (
      typeof parsed.sub !== 'number' ||
      typeof parsed.name !== 'string' ||
      typeof parsed.email !== 'string'
    ) {
      return null;
    }
    return { id: parsed.sub, name: parsed.name, email: parsed.email };
  } catch {
    return null;
  }
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ detail: 'Please sign in to perform this action.' });
    return;
  }
  const token = authHeader.slice(7).trim();
  const payload = verifyJwt(token);
  if (!payload) {
    res.status(401).json({ detail: 'Your session is invalid or expired. Please sign in again.' });
    return;
  }
  req.user = payload;
  next();
}

function computeCounts(): EquipmentCounts {
  return {
    total: equipmentList.length,
    available: equipmentList.filter((item) => item.status === 'Available').length,
    in_use: equipmentList.filter((item) => item.status === 'In Use').length,
    maintenance: equipmentList.filter((item) => item.status === 'Maintenance').length,
    retired: equipmentList.filter((item) => item.status === 'Retired').length,
  };
}

function generateAssetCode(id: number): string {
  return `EQ-${1000 + id}`;
}

function isValidStatus(value: unknown): value is EquipmentStatus {
  return typeof value === 'string' && ALLOWED_STATUSES.includes(value as EquipmentStatus);
}

function sanitizeText(value: unknown, maxLength: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLength);
}

function recordActivity(entry: Omit<ActivityRecord, 'id' | 'timestamp'>): void {
  const created: ActivityRecord = {
    id: nextActivityId++,
    timestamp: new Date().toISOString(),
    ...entry,
  };
  activityLog.unshift(created);
  if (activityLog.length > 50) {
    activityLog.pop();
  }
  broadcast({ type: 'activity:added', entry: created });
}

const app = express();
app.use(express.json({ limit: '256kb' }));

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws/equipment' });

interface TrackedSocket extends WebSocket {
  isAlive?: boolean;
}

function broadcast(payload: unknown): void {
  const message = JSON.stringify(payload);
  for (const client of wss.clients) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(message);
    }
  }
}

function broadcastPresence(): void {
  let openCount = 0;
  for (const client of wss.clients) {
    if (client.readyState === WebSocket.OPEN) openCount++;
  }
  broadcast({ type: 'presence:count', clientCount: openCount });
}

wss.on('connection', (socket: TrackedSocket) => {
  socket.isAlive = true;

  socket.on('pong', () => {
    socket.isAlive = true;
  });

  socket.on('message', (raw) => {
    try {
      const data = JSON.parse(raw.toString()) as { type?: string };
      if (data.type === 'ping') {
        socket.send(JSON.stringify({ type: 'pong' }));
      }
    } catch {
      // Ignore malformed frames
    }
  });

  socket.on('close', () => {
    broadcastPresence();
  });

  socket.on('error', () => {
    socket.terminate();
  });

  let openCount = 0;
  for (const client of wss.clients) {
    if (client.readyState === WebSocket.OPEN) openCount++;
  }
  socket.send(JSON.stringify({ type: 'connection:ready', clientCount: openCount }));
  broadcastPresence();
});

const heartbeat = setInterval(() => {
  for (const client of wss.clients) {
    const tracked = client as TrackedSocket;
    if (tracked.isAlive === false) {
      tracked.terminate();
      continue;
    }
    tracked.isAlive = false;
    tracked.ping();
  }
}, 30000);

wss.on('close', () => {
  clearInterval(heartbeat);
});

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' });
});

app.post('/api/auth/register', (req, res) => {
  const name = sanitizeText(req.body?.name, 80);
  const email = sanitizeText(req.body?.email, 120).toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (name.length < 2) {
    res.status(400).json({ detail: 'Please enter your full name (at least 2 characters).' });
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ detail: 'Please enter a valid email address.' });
    return;
  }
  if (password.length < 6) {
    res.status(400).json({ detail: 'Password must be at least 6 characters long.' });
    return;
  }
  if (users.some((u) => u.email === email)) {
    res.status(409).json({ detail: 'An account with this email already exists.' });
    return;
  }

  const { hash, salt } = hashPassword(password);
  const user: UserRecord = {
    id: nextUserId++,
    name,
    email,
    password_hash: hash,
    password_salt: salt,
    created_at: new Date().toISOString(),
  };
  users.push(user);

  const publicUser = { id: user.id, name: user.name, email: user.email, created_at: user.created_at };
  const token = createJwt({ id: user.id, name: user.name, email: user.email });
  res.status(201).json({ access_token: token, token_type: 'bearer', user: publicUser });
});

app.post('/api/auth/login', (req, res) => {
  const email = sanitizeText(req.body?.email, 120).toLowerCase();
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!email || !password) {
    res.status(400).json({ detail: 'Email and password are required.' });
    return;
  }

  const user = users.find((u) => u.email === email);
  if (!user || !verifyPassword(password, user.password_salt, user.password_hash)) {
    res.status(401).json({ detail: 'Invalid email or password.' });
    return;
  }

  const publicUser = { id: user.id, name: user.name, email: user.email, created_at: user.created_at };
  const token = createJwt({ id: user.id, name: user.name, email: user.email });
  res.json({ access_token: token, token_type: 'bearer', user: publicUser });
});

app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json(req.user);
});

app.get('/api/equipment', (req, res) => {
  const search = sanitizeText(req.query.search, 100).toLowerCase();
  const status = sanitizeText(req.query.status, 40);

  let items = [...equipmentList];

  if (status && status !== 'All') {
    if (!isValidStatus(status)) {
      res.status(400).json({ detail: 'Invalid status filter value.' });
      return;
    }
    items = items.filter((item) => item.status === status);
  }

  if (search) {
    items = items.filter(
      (item) =>
        item.name.toLowerCase().includes(search) ||
        item.type.toLowerCase().includes(search) ||
        item.asset_code.toLowerCase().includes(search) ||
        item.location.toLowerCase().includes(search)
    );
  }

  items.sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  res.json({ items, counts: computeCounts() });
});

app.get('/api/equipment/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ detail: 'Equipment ID must be a positive integer.' });
    return;
  }
  const item = equipmentList.find((entry) => entry.id === id);
  if (!item) {
    res.status(404).json({ detail: 'Equipment item not found.' });
    return;
  }
  res.json(item);
});

app.post('/api/equipment', requireAuth, (req: AuthenticatedRequest, res) => {
  const name = sanitizeText(req.body?.name, 120);
  const type = sanitizeText(req.body?.type, 80);
  const status = req.body?.status;
  const location = sanitizeText(req.body?.location, 100) || 'Main Lab';
  const notes = sanitizeText(req.body?.notes, 400);
  const providedCode = sanitizeText(req.body?.asset_code, 32).toUpperCase();

  if (name.length < 2) {
    res.status(400).json({ detail: 'Equipment name must be at least 2 characters.' });
    return;
  }
  if (type.length < 2) {
    res.status(400).json({ detail: 'Equipment type is required.' });
    return;
  }
  if (!isValidStatus(status)) {
    res.status(400).json({
      detail: `Status must be one of: ${ALLOWED_STATUSES.join(', ')}.`,
    });
    return;
  }

  const id = nextEquipmentId++;
  const asset_code = providedCode || generateAssetCode(id);
  if (equipmentList.some((entry) => entry.asset_code.toUpperCase() === asset_code)) {
    res.status(409).json({ detail: `Asset code ${asset_code} is already assigned.` });
    return;
  }

  const timestamp = new Date().toISOString();
  const actor = req.user?.name || 'User';

  const newItem: EquipmentRecord = {
    id,
    asset_code,
    name,
    type,
    status,
    location,
    notes,
    updated_by: actor,
    created_at: timestamp,
    updated_at: timestamp,
  };

  equipmentList.unshift(newItem);
  broadcast({ type: 'equipment:created', item: newItem, counts: computeCounts(), actor });
  recordActivity({
    equipment_id: newItem.id,
    equipment_name: newItem.name,
    action: 'created',
    details: `Added ${newItem.type} (${newItem.asset_code}) as ${newItem.status}`,
    actor,
  });

  res.status(201).json(newItem);
});

app.put('/api/equipment/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ detail: 'Equipment ID must be a positive integer.' });
    return;
  }

  const index = equipmentList.findIndex((entry) => entry.id === id);
  if (index === -1) {
    res.status(404).json({ detail: 'Equipment item not found.' });
    return;
  }

  const existing = equipmentList[index];
  const name = sanitizeText(req.body?.name, 120);
  const type = sanitizeText(req.body?.type, 80);
  const status = req.body?.status;
  const location = sanitizeText(req.body?.location, 100) || existing.location;
  const notes = sanitizeText(req.body?.notes, 400);
  const asset_code = sanitizeText(req.body?.asset_code, 32).toUpperCase() || existing.asset_code;

  if (name.length < 2) {
    res.status(400).json({ detail: 'Equipment name must be at least 2 characters.' });
    return;
  }
  if (type.length < 2) {
    res.status(400).json({ detail: 'Equipment type is required.' });
    return;
  }
  if (!isValidStatus(status)) {
    res.status(400).json({
      detail: `Status must be one of: ${ALLOWED_STATUSES.join(', ')}.`,
    });
    return;
  }
  if (
    asset_code !== existing.asset_code &&
    equipmentList.some((entry) => entry.id !== id && entry.asset_code.toUpperCase() === asset_code)
  ) {
    res.status(409).json({ detail: `Asset code ${asset_code} is already assigned.` });
    return;
  }

  const previousStatus = existing.status;
  const actor = req.user?.name || 'User';
  const updated: EquipmentRecord = {
    ...existing,
    asset_code,
    name,
    type,
    status,
    location,
    notes,
    updated_by: actor,
    updated_at: new Date().toISOString(),
  };

  equipmentList[index] = updated;
  broadcast({
    type: 'equipment:updated',
    item: updated,
    counts: computeCounts(),
    previousStatus: previousStatus !== status ? previousStatus : undefined,
    actor,
  });

  recordActivity({
    equipment_id: updated.id,
    equipment_name: updated.name,
    action: previousStatus !== status ? 'status_changed' : 'updated',
    details:
      previousStatus !== status
        ? `Status changed from ${previousStatus} to ${status}`
        : `Updated details for ${updated.asset_code}`,
    actor,
  });

  res.json(updated);
});

app.patch('/api/equipment/:id/status', requireAuth, (req: AuthenticatedRequest, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ detail: 'Equipment ID must be a positive integer.' });
    return;
  }

  const index = equipmentList.findIndex((entry) => entry.id === id);
  if (index === -1) {
    res.status(404).json({ detail: 'Equipment item not found.' });
    return;
  }

  const status = req.body?.status;
  if (!isValidStatus(status)) {
    res.status(400).json({
      detail: `Status must be one of: ${ALLOWED_STATUSES.join(', ')}.`,
    });
    return;
  }

  const existing = equipmentList[index];
  if (existing.status === status) {
    res.json(existing);
    return;
  }

  const previousStatus = existing.status;
  const actor = req.user?.name || 'User';
  const updated: EquipmentRecord = {
    ...existing,
    status,
    updated_by: actor,
    updated_at: new Date().toISOString(),
  };

  equipmentList[index] = updated;
  broadcast({
    type: 'equipment:updated',
    item: updated,
    counts: computeCounts(),
    previousStatus,
    actor,
  });

  recordActivity({
    equipment_id: updated.id,
    equipment_name: updated.name,
    action: 'status_changed',
    details: `Status changed from ${previousStatus} to ${status}`,
    actor,
  });

  res.json(updated);
});

app.delete('/api/equipment/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ detail: 'Equipment ID must be a positive integer.' });
    return;
  }

  const index = equipmentList.findIndex((entry) => entry.id === id);
  if (index === -1) {
    res.status(404).json({ detail: 'Equipment item not found.' });
    return;
  }

  const [removed] = equipmentList.splice(index, 1);
  const actor = req.user?.name || 'User';

  broadcast({
    type: 'equipment:deleted',
    id: removed.id,
    name: removed.name,
    counts: computeCounts(),
    actor,
  });

  recordActivity({
    equipment_id: null,
    equipment_name: removed.name,
    action: 'deleted',
    details: `Removed ${removed.asset_code} from inventory`,
    actor,
  });

  res.json({ message: 'Equipment deleted.', id: removed.id });
});

app.get('/api/activity', (_req, res) => {
  res.json({ items: activityLog });
});

async function startServer(): Promise<void> {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`TrackBench server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
