const Router = require('@koa/router');
const controller = require('../controllers/metrics.controller');

const router = new Router({ prefix: '/api/metrics' });

router.get('/', controller.get);

module.exports = router;
