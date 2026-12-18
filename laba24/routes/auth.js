'use strict';

const Router = require('@koa/router');
const controller = require('../controllers/auth');
const { validate } = require('../middleware/validation');
const { rateLimit } = require('../middleware/rateLimit');
const schemas = require('../validators/schemas');

const router = new Router({ prefix: '/api/auth' });

router.post('/register', validate(schemas.register), controller.register);
router.post('/login', rateLimit({ windowMs: 60000, max: Number(process.env.LOGIN_RATE_LIMIT_MAX || 10), keyPrefix: 'login' }), validate(schemas.login), controller.login);
router.post('/refresh', validate(schemas.refresh), controller.refresh);
router.post('/logout', validate(schemas.refresh), controller.logout);

module.exports = router;
