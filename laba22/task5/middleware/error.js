const STATUS_MAP = {
  ER_DUP_ENTRY: 409,
  ER_NO_REFERENCED_ROW: 400,
  ER_NO_REFERENCED_ROW_2: 400,
  ER_ROW_IS_REFERENCED: 409,
  ER_ROW_IS_REFERENCED_2: 409,
  ER_BAD_NULL_ERROR: 400,
  ER_PARSE_ERROR: 400,
  ER_DATA_TOO_LONG: 400,
  ECONNREFUSED: 503,
  PROTOCOL_CONNECTION_LOST: 503,
  ETIMEDOUT: 503,
  VALIDATION_ERROR: 422,
  NOT_FOUND: 404,
};

const mapStatus = (error) => STATUS_MAP[error.code] || error.status || 500;

module.exports = () => async (ctx, next) => {
  try {
    await next();
    if (ctx.status === 404 && !ctx.body) {
      ctx.status = 404;
      ctx.body = { error: { code: 'NOT_FOUND', message: `route ${ctx.method} ${ctx.path} not found`, status: 404 } };
    }
  } catch (error) {
    const status = mapStatus(error);
    ctx.status = status;
    ctx.body = {
      error: {
        code: error.code || 'INTERNAL_ERROR',
        message: error.message,
        status,
      },
    };
  }
};
