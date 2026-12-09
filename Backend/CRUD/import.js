const { ImportBill } = require('../Models/models');
const { createCrudService } = require('../Config/crudFactory');

module.exports = createCrudService({
  Model: ImportBill,
  jsonFile: 'import_database.json',
});