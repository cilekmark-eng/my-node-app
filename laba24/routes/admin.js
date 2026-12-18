'use strict';

const Router = require('@koa/router');
const controller = require('../controllers/admin');
const { validate } = require('../middleware/validation');
const { authMiddleware } = require('../middleware/auth');
const { requireRole } = require('../middleware/role');
const schemas = require('../validators/schemas');

const router = new Router();

router.get('/api/admin/users', authMiddleware, requireRole('admin'), validate(schemas.userQuery, 'query'), controller.listUsers);

module.exports = router;
