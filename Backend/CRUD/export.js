const { ExportBill } = require('../Models/models');
const { createCrudService } = require('../Config/crudFactory');

module.exports = createCrudService({
  Model: ExportBill,
  jsonFile: 'export_database.json',
});