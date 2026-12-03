const crypto = require('crypto');
const { readJsonList, writeJsonList, normalizeRecord } = require('./jsonStore');

function createCrudService({ Model, jsonFile, checkDuplicate = null }) {
  function syncJson(list) {
    return writeJsonList(jsonFile, list.map(normalizeRecord));
  }

  // সব ডাটা পড়া (JSON-এ id/version না থাকলে স্থায়ীভাবে সেভ করে নেবে)
  async function readAll() {
    const rawList = readJsonList(jsonFile);
    let mutated = false;

    const normalizedList = rawList.map((item) => {
      const hasId = Boolean(item && typeof item === 'object' && item.id);
      const hasVersion = Boolean(item && typeof item === 'object' && typeof item.version === 'number');
      if (!hasId || !hasVersion) mutated = true;
      return normalizeRecord(item);
    });

    if (mutated) {
      writeJsonList(jsonFile, normalizedList);
    }

    return normalizedList;
  }

  // নির্দিষ্ট ১টি ডাটা পড়া
  async function readOne(id) {
    const list = await readAll();
    return list.find((item) => item.id === id) || null;
  }

  // নতুন ডাটা তৈরি (JSON + MongoDB)
  async function create(payload) {
    try {
      const currentList = await readAll();

      if (checkDuplicate) {
        const dupError = checkDuplicate(payload, currentList, null);
        if (dupError) {
          return { status: 409, body: { success: false, duplicate: true, message: dupError, data: currentList } };
        }
      }

      const newRecord = normalizeRecord({
        ...payload,
        id: payload.id || crypto.randomUUID(),
        version: 1,
        updatedAt: new Date().toISOString(),
      });

      const savedList = syncJson([newRecord, ...currentList]);
      await Model.updateOne({ id: newRecord.id }, { $set: newRecord }, { upsert: true });

      return { status: 201, body: { success: true, item: newRecord, data: savedList } };
    } catch (err) {
      console.error(`[${jsonFile}] Create error:`, err.message);
      return { status: 500, body: { success: false, message: err.message } };
    }
  }

  // ডাটা আপডেট করা (JSON + MongoDB)
  async function updateById(id, patchPayload, baseVersion) {
    try {
      const currentList = await readAll();
      const idx = currentList.findIndex((item) => item.id === id);

      if (idx === -1) {
        return { status: 404, body: { success: false, message: 'Record not found' } };
      }

      const existing = currentList[idx];

      if (typeof baseVersion === 'number' && existing.version !== baseVersion) {
        return {
          status: 409,
          body: {
            success: false,
            conflict: true,
            message: 'এই রেকর্ডটি অন্য জায়গা থেকে ইতিমধ্যে আপডেট হয়েছে। লেটেস্ট ডাটা লোড করা হয়েছে।',
            latestItem: existing,
            data: currentList,
          },
        };
      }

      if (checkDuplicate) {
        const mergedPreview = { ...existing, ...patchPayload };
        const dupError = checkDuplicate(mergedPreview, currentList, id);
        if (dupError) {
          return { status: 409, body: { success: false, duplicate: true, message: dupError, data: currentList } };
        }
      }

      const { _id, id: _ignore, ...cleanPatch } = patchPayload || {};
      const updatedItem = normalizeRecord({
        ...existing,
        ...cleanPatch,
        id: existing.id,
        version: (existing.version || 1) + 1,
        updatedAt: new Date().toISOString(),
      });

      const nextList = [...currentList];
      nextList[idx] = updatedItem;

      const savedList = syncJson(nextList);
      await Model.updateOne({ id }, { $set: updatedItem }, { upsert: true });

      return { status: 200, body: { success: true, item: updatedItem, data: savedList } };
    } catch (err) {
      console.error(`[${jsonFile}] Update error:`, err.message);
      return { status: 500, body: { success: false, message: err.message } };
    }
  }

  // ডাটা ডিলিট করা (JSON + MongoDB)
  async function deleteById(id) {
    try {
      const currentList = await readAll();
      const filtered = currentList.filter((item) => item.id !== id);

      if (filtered.length === currentList.length) {
        return { status: 404, body: { success: false, message: 'Record not found' } };
      }

      const savedList = syncJson(filtered);
      await Model.deleteOne({ id });

      return { status: 200, body: { success: true, data: savedList } };
    } catch (err) {
      console.error(`[${jsonFile}] Delete error:`, err.message);
      return { status: 500, body: { success: false, message: err.message } };
    }
  }

  // পুরো লিস্ট রিপ্লেস করা (JSON + MongoDB)
  async function replaceAll(list) {
    const savedList = syncJson(list);
    await Model.deleteMany({});
    if (savedList.length) {
      await Model.insertMany(savedList);
    }
    return savedList;
  }

  return { create, readAll, readOne, updateById, deleteById, replaceAll };
}

module.exports = { createCrudService };