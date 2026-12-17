const Router = require('@koa/router');
const controller = require('../controllers/student.controller');

const router = new Router({ prefix: '/api/students' });

router.get('/', controller.list);
router.get('/stats', controller.stats);
router.get('/search', controller.search);
router.post('/', controller.create);
router.post('/batch', controller.batch);
router.get('/:id', controller.get);
router.put('/:id', controller.update);
router.delete('/:id', controller.remove);

module.exports = router;
