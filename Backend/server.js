
const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json({ limit: '10mb' }));

const dbDir = path.join(__dirname, 'Database');
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

const payorderDBfile = path.join(dbDir, 'payorder_database.json');
const importDbFile = path.join(dbDir, 'import_database.json');
const shortPositionDbFile = path.join(dbDir, 'short_position.json');

const importSseClients = new Set();
const shortPosSseClients = new Set();

function broadcastUpdate(clients, type) {
  const payload = `data: ${JSON.stringify({ type, ts: Date.now() })}\n\n`;
  for (const client of clients) {
    client.write(payload);
  }
}

function readJsonArray(filePath) {
  if (!fs.existsSync(filePath)) return [];
  const data = fs.readFileSync(filePath, 'utf8');
  const parsed = JSON.parse(data || '[]');
  return Array.isArray(parsed) ? parsed : [];
}

function writeJsonFile(filePath, payload) {
  const tmpPath = `${filePath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(payload, null, 2), 'utf8');
  fs.renameSync(tmpPath, filePath);
}

function normalizeListWithId(list) {
  let mutated = false;
  const normalized = list.map((item) => {
    const rec = item && typeof item === 'object' ? { ...item } : {};
    if (!rec.id) {
      rec.id = crypto.randomUUID();
      mutated = true;
    }
    if (typeof rec.version !== 'number') {
      rec.version = 1;
      mutated = true;
    }
    return rec;
  });
  return { normalized, mutated };
}

function getNormalizedDb(filePath) {
  const raw = readJsonArray(filePath);
  const { normalized, mutated } = normalizeListWithId(raw);
  if (mutated) {
    writeJsonFile(filePath, normalized);
  }
  return normalized;
}

function attachSse(req, res, clientSet) {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  clientSet.add(res);
  const keepAlive = setInterval(() => {
    res.write(': ping\n\n');
  }, 25000);

  req.on('close', () => {
    clearInterval(keepAlive);
    clientSet.delete(res);
  });
}

// Health Check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', port: PORT });
});

// SSE Streams
app.get('/api/imports/stream', (req, res) => attachSse(req, res, importSseClients));
app.get('/api/shortposition/stream', (req, res) => attachSse(req, res, shortPosSseClients));

// Payorder Routes
app.get('/api/payorder', (req, res) => {
  try {
    res.json(readJsonArray(payorderDBfile));
  } catch (err) {
    console.error('Payorder GET error:', err);
    res.status(500).json({ error: 'Failed to read database' });
  }
});

app.post('/api/payorder', (req, res) => {
  try {
    writeJsonFile(payorderDBfile, req.body);
    res.status(200).json({ success: true, message: 'Saved successfully' });
  } catch (err) {
    console.error('Payorder POST error:', err);
    res.status(500).json({ success: false, error: 'Failed to save database' });
  }
});

// ================= IMPORT BILLS ROUTES =================
app.get('/api/imports', (req, res) => {
  try {
    res.json(getNormalizedDb(importDbFile));
  } catch (err) {
    console.error('Imports GET error:', err);
    res.status(500).json({ error: 'Failed to read import database' });
  }
});

app.post('/api/imports/item', (req, res) => {
  try {
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
      return res.status(400).json({ success: false, message: 'Invalid bill payload' });
    }
    const currentList = getNormalizedDb(importDbFile);
    const newRecord = {
      ...req.body,
      id: req.body.id || crypto.randomUUID(),
      version: 1,
      updatedAt: new Date().toISOString(),
    };
    const updatedList = [newRecord, ...currentList];
    writeJsonFile(importDbFile, updatedList);
    broadcastUpdate(importSseClients, 'imports_updated');
    return res.status(201).json({ success: true, item: newRecord, data: updatedList });
  } catch (err) {
    console.error('Import item POST error:', err);
    return res.status(500).json({ success: false, error: 'Failed to create import bill' });
  }
});

app.patch('/api/imports/:id', (req, res) => {
  try {
    const { id } = req.params;
    const { data: incomingPatch, baseVersion } = req.body || {};
    const patchPayload = incomingPatch && typeof incomingPatch === 'object' ? incomingPatch : req.body;

    if (!patchPayload || typeof patchPayload !== 'object' || Array.isArray(patchPayload)) {
      return res.status(400).json({ success: false, message: 'Invalid update payload' });
    }

    const currentList = getNormalizedDb(importDbFile);
    const idx = currentList.findIndex((item) => item.id === id);
    if (idx === -1) {
      return res.status(404).json({ success: false, message: 'Record not found' });
    }

    const existingItem = currentList[idx];
    if (typeof baseVersion === 'number' && existingItem.version !== baseVersion) {
      return res.status(409).json({
        success: false,
        conflict: true,
        message: 'এই রেকর্ডটি অন্য জায়গা থেকে ইতিমধ্যে আপডেট হয়েছে। লেটেস্ট ডাটা লোড করা হয়েছে।',
        latestItem: existingItem,
        data: currentList,
      });
    }

    const updatedItem = {
      ...existingItem,
      ...patchPayload,
      id: existingItem.id,
      version: (existingItem.version || 1) + 1,
      updatedAt: new Date().toISOString(),
    };

    const updatedList = [...currentList];
    updatedList[idx] = updatedItem;
    writeJsonFile(importDbFile, updatedList);
    broadcastUpdate(importSseClients, 'imports_updated');

    return res.status(200).json({ success: true, item: updatedItem, data: updatedList });
  } catch (err) {
    console.error('Import PATCH error:', err);
    return res.status(500).json({ success: false, error: 'Failed to update import bill' });
  }
});

app.delete('/api/imports/:id', (req, res) => {
  try {
    const { id } = req.params;
    const currentList = getNormalizedDb(importDbFile);
    const filtered = currentList.filter((item) => item.id !== id);
    if (filtered.length === currentList.length) {
      return res.status(404).json({ success: false, message: 'Record not found' });
    }
    writeJsonFile(importDbFile, filtered);
    broadcastUpdate(importSseClients, 'imports_updated');
    return res.status(200).json({ success: true, data: filtered });
  } catch (err) {
    console.error('Import DELETE error:', err);
    return res.status(500).json({ success: false, error: 'Failed to delete import bill' });
  }
});

app.post('/api/imports', (req, res) => {
  try {
    if (Array.isArray(req.body)) {
      const { normalized } = normalizeListWithId(req.body);
      writeJsonFile(importDbFile, normalized);
      broadcastUpdate(importSseClients, 'imports_updated');
      return res.status(200).json({ success: true, message: 'Saved successfully', data: normalized });
    }

    if (req.body && typeof req.body === 'object') {
      const existing = getNormalizedDb(importDbFile);
      const newRec = {
        ...req.body,
        id: req.body.id || crypto.randomUUID(),
        version: 1,
        updatedAt: new Date().toISOString(),
      };
      const updated = [newRec, ...existing];
      writeJsonFile(importDbFile, updated);
      broadcastUpdate(importSseClients, 'imports_updated');
      return res.status(200).json({ success: true, message: 'Forwarded and saved successfully', data: updated });
    }

    return res.status(400).json({ success: false, message: 'Invalid payload' });
  } catch (err) {
    console.error('Imports POST error:', err);
    return res.status(500).json({ success: false, error: 'Failed to save import database' });
  }
});

// ================= SHORT POSITION ROUTES =================
app.get('/api/shortposition', (req, res) => {
  try {
    res.json(getNormalizedDb(shortPositionDbFile));
  } catch (err) {
    console.error('Short Position GET error:', err);
    res.status(500).json({ error: 'Failed to read short position database' });
  }
});

app.post('/api/shortposition/item', (req, res) => {
  try {
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
      return res.status(400).json({ success: false, message: 'Invalid record payload' });
    }

    const currentList = getNormalizedDb(shortPositionDbFile);
    const jobNo = String(req.body.jobNo || '').trim().toLowerCase();
    if (jobNo && currentList.some((r) => r.jobNo && r.jobNo.trim().toLowerCase() === jobNo)) {
      return res.status(409).json({
        success: false,
        duplicate: true,
        message: `সতর্কতা: Job No "${req.body.jobNo}" টি ইতিমধ্যে রেকর্ডে রয়েছে!`,
        data: currentList,
      });
    }

    const newRecord = {
      ...req.body,
      id: req.body.id || crypto.randomUUID(),
      version: 1,
      updatedAt: new Date().toISOString(),
    };

    const updatedList = [newRecord, ...currentList];
    writeJsonFile(shortPositionDbFile, updatedList);
    broadcastUpdate(shortPosSseClients, 'shortposition_updated');
    return res.status(201).json({ success: true, item: newRecord, data: updatedList });
  } catch (err) {
    console.error('Short Position item POST error:', err);
    return res.status(500).json({ success: false, error: 'Failed to save record' });
  }
});

app.patch('/api/shortposition/:id', (req, res) => {
  try {
    const { id } = req.params;
    const { data: incomingPatch, baseVersion } = req.body || {};
    const patchPayload = incomingPatch && typeof incomingPatch === 'object' ? incomingPatch : req.body;

    if (!patchPayload || typeof patchPayload !== 'object' || Array.isArray(patchPayload)) {
      return res.status(400).json({ success: false, message: 'Invalid update payload' });
    }

    const currentList = getNormalizedDb(shortPositionDbFile);
    const idx = currentList.findIndex((item) => item.id === id);
    if (idx === -1) {
      return res.status(404).json({ success: false, message: 'Record not found' });
    }

    const existingItem = currentList[idx];
    if (typeof baseVersion === 'number' && existingItem.version !== baseVersion) {
      return res.status(409).json({
        success: false,
        conflict: true,
        message: 'এই রেকর্ডটি অন্য জায়গা থেকে ইতিমধ্যে আপডেট হয়েছে। লেটেস্ট ডাটা লোড করা হয়েছে।',
        latestItem: existingItem,
        data: currentList,
      });
    }

    const jobNo = String(patchPayload.jobNo ?? existingItem.jobNo ?? '').trim().toLowerCase();
    if (
      jobNo &&
      currentList.some((r) => r.id !== id && r.jobNo && r.jobNo.trim().toLowerCase() === jobNo)
    ) {
      return res.status(409).json({
        success: false,
        duplicate: true,
        message: `সতর্কতা: Job No "${patchPayload.jobNo}" টি ইতিমধ্যে অন্য রেকর্ডে রয়েছে!`,
        data: currentList,
      });
    }

    const updatedItem = {
      ...existingItem,
      ...patchPayload,
      id: existingItem.id,
      version: (existingItem.version || 1) + 1,
      updatedAt: new Date().toISOString(),
    };

    const updatedList = [...currentList];
    updatedList[idx] = updatedItem;
    writeJsonFile(shortPositionDbFile, updatedList);
    broadcastUpdate(shortPosSseClients, 'shortposition_updated');

    return res.status(200).json({ success: true, item: updatedItem, data: updatedList });
  } catch (err) {
    console.error('Short Position PATCH error:', err);
    return res.status(500).json({ success: false, error: 'Failed to update record' });
  }
});

app.delete('/api/shortposition/:id', (req, res) => {
  try {
    const { id } = req.params;
    const currentList = getNormalizedDb(shortPositionDbFile);
    const filtered = currentList.filter((item) => item.id !== id);
    if (filtered.length === currentList.length) {
      return res.status(404).json({ success: false, message: 'Record not found' });
    }
    writeJsonFile(shortPositionDbFile, filtered);
    broadcastUpdate(shortPosSseClients, 'shortposition_updated');
    return res.status(200).json({ success: true, data: filtered });
  } catch (err) {
    console.error('Short Position DELETE error:', err);
    return res.status(500).json({ success: false, error: 'Failed to delete record' });
  }
});

app.post('/api/shortposition', (req, res) => {
  try {
    if (!Array.isArray(req.body)) {
      return res.status(400).json({ success: false, message: 'Expected an array of records' });
    }
    const { normalized } = normalizeListWithId(req.body);
    writeJsonFile(shortPositionDbFile, normalized);
    broadcastUpdate(shortPosSseClients, 'shortposition_updated');
    res.status(200).json({ success: true, message: 'Saved successfully', data: normalized });
  } catch (err) {
    console.error('Short Position POST error:', err);
    res.status(500).json({ success: false, error: 'Failed to save short position database' });
  }
});

// Serve React production build if present
const buildDir = path.join(__dirname, 'build');
if (fs.existsSync(buildDir)) {
  app.use(express.static(buildDir));
  app.get('*', (req, res) => {
    res.sendFile(path.join(buildDir, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`Backend running on port ${PORT}`);
});