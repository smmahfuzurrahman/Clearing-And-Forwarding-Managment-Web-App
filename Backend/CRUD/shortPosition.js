const { ShortPosition } = require('../Models/models');
const { createCrudService } = require('../Config/crudFactory');

function checkDuplicateJobNo(record, list, ignoreId) {
  const jobNo = String(record.jobNo || '').trim().toLowerCase();
  if (!jobNo) return null;

  const isDuplicate = list.some(
    (r) => r.id !== ignoreId && r.jobNo && String(r.jobNo).trim().toLowerCase() === jobNo
  );

  return isDuplicate ? `সতর্কতা: Job No "${record.jobNo}" টি ইতিমধ্যে রেকর্ডে রয়েছে!` : null;
}

module.exports = createCrudService({
  Model: ShortPosition,
  jsonFile: 'short_position.json',
  checkDuplicate: checkDuplicateJobNo,
});