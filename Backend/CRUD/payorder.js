const { Payorder } = require('../Models/models');
const { createCrudService } = require('../Config/crudFactory');

module.exports = createCrudService({
  Model: Payorder,
  jsonFile: 'payorder_database.json',
});