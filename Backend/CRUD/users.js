const { User } = require('../Models/models');
const { createCrudService } = require('../Config/crudFactory');

module.exports = createCrudService({
  Model: User,
  jsonFile: 'users_database.json',
});