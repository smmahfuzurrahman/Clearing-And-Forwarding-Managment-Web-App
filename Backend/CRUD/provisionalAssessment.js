const { ProvisionalAssessment } = require('../Models/models');
const { createCrudService } = require('../Config/crudFactory');

module.exports = createCrudService({
  Model: ProvisionalAssessment,
  jsonFile: 'provisionalassessment.json',
});