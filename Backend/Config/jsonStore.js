const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const dbDir = path.join(__dirname, '..', 'Database');
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

function getJsonFilePath(fileName) {
  return path.join(dbDir, fileName);
}

function readJsonList(fileName) {
  const filePath = getJsonFilePath(fileName);
  if (!fs.existsSync(filePath)) return [];
  const raw = fs.readFileSync(filePath, 'utf8');
  const parsed = JSON.parse(raw || '[]');
  return Array.isArray(parsed) ? parsed : [];
}

function writeJsonList(fileName, list) {
  const filePath = getJsonFilePath(fileName);
  const tmpPath = `${filePath}.tmp`;
  const cleanList = Array.isArray(list) ? list : [];
  fs.writeFileSync(tmpPath, JSON.stringify(cleanList, null, 2), 'utf8');
  fs.renameSync(tmpPath, filePath);
  return cleanList;
}

function normalizeRecord(item) {
  const rec = item && typeof item === 'object' ? { ...item } : {};
  const { _id, ...withoutMongoId } = rec;
  return {
    ...withoutMongoId,
    id: withoutMongoId.id || crypto.randomUUID(),
    version: typeof withoutMongoId.version === 'number' ? withoutMongoId.version : 1,
    updatedAt: withoutMongoId.updatedAt || new Date().toISOString(),
  };
}

module.exports = {
  dbDir,
  getJsonFilePath,
  readJsonList,
  writeJsonList,
  normalizeRecord,
};