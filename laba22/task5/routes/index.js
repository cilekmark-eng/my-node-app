const Router = require('@koa/router');
const config = require('../config');
const { StudentService } = require('../services/student.service');
const { GroupService } = require('../services/group.service');
const studentController = require('../controllers/student.controller');
const groupController = require('../controllers/group.controller');
const metricsController = require('../controllers/metrics.controller');

module.exports = (db, cache) => {
  const router = new Router();
  const students = studentController(new StudentService(db));
  const groups = groupController(new GroupService(db));
  const metrics = metricsController(db, cache);

  router.get('/health', (ctx) => {
    ctx.body = { data: { status: 'ok', group: config.app.groupName } };
  });

  router.post('/api/students', students.create);
  router.get('/api/students', students.list);
  router.get('/api/students/stats', students.stats);
  router.post('/api/students/batch', students.batch);
  router.get('/api/students/:id', students.getById);
  router.put('/api/students/:id', students.update);
  router.delete('/api/students/:id', students.remove);

  router.post('/api/groups', groups.create);
  router.get('/api/groups', groups.list);
  router.get('/api/groups/:id', groups.getById);
  router.get('/api/groups/:id/students', groups.students);
  router.delete('/api/groups/:id', groups.remove);

  router.get('/api/metrics', metrics.metrics);
  router.get('/api/cache/stats', metrics.cacheStats);

  return router;
};
