const { Bhomra } = require('../Models/models');
const { createCrudService } = require('../Config/crudFactory');

module.exports = createCrudService({
  Model: Bhomra,
  jsonFile: 'bhomra_database.json',
});