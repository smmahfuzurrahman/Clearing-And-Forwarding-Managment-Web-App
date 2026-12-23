const mongoose = require('mongoose');
const crypto = require('crypto');

// Nested/subdocument স্কিমা বানালে _id তৈরি না হওয়ার জন্য এই হেল্পার ব্যবহার করতে পারেন
function createSubSchema(fields = {}) {
  return new mongoose.Schema(fields, { _id: false, versionKey: false });
}

function hideMongoId(_, ret) {
  delete ret._id;
  return ret;
}

function makeModel(modelName, collectionName, extraFields = {}) {
  const schema = new mongoose.Schema(
    {
      id: { type: String, default: () => crypto.randomUUID(), unique: true, index: true },
      version: { type: Number, default: 1 },
      updatedAt: { type: String, default: () => new Date().toISOString() },
      ...extraFields,
    },
    {
      strict: false,
      versionKey: false,
      toObject: { transform: hideMongoId },
      toJSON: { transform: hideMongoId },
    }
  );

  return mongoose.model(modelName, schema, collectionName);
}

module.exports = {
  createSubSchema,
  Bhomra: makeModel('Bhomra', 'bhomra_database'),
  ExportBill: makeModel('ExportBill', 'export_database'),
  ImportBill: makeModel('ImportBill', 'import_database'),
  Payorder: makeModel('Payorder', 'payorder_database'),
  ProvisionalAssessment: makeModel('ProvisionalAssessment', 'provisionalassessment_database'),
  ShortPosition: makeModel('ShortPosition', 'short_position', { jobNo: { type: String, default: '' } }),
  User: makeModel('User', 'users_database'),
};