'use strict';

const Router = require('@koa/router');
const controller = require('../controllers/users');
const { validate } = require('../middleware/validation');
const { authMiddleware } = require('../middleware/auth');
const schemas = require('../validators/schemas');

const router = new Router({ prefix: '/api/users' });

router.get('/', validate(schemas.userQuery, 'query'), controller.list);
router.get('/search', validate(schemas.searchQuery, 'query'), controller.search);
router.get('/stats', controller.stats);
router.get('/export', validate(schemas.userQuery, 'query'), controller.exportCsv);
router.get('/:id', validate(schemas.idParam, 'params'), controller.get);

router.post('/', authMiddleware, validate(schemas.createUser), controller.create);
router.put('/:id', authMiddleware, validate(schemas.idParam, 'params'), validate(schemas.updateUser), controller.update);
router.delete('/:id', authMiddleware, validate(schemas.idParam, 'params'), controller.remove);

module.exports = router;
