'use strict';

function validate(schema, source = 'body') {
  return async (ctx, next) => {
    const input = source === 'query'
      ? ctx.query
      : source === 'params'
        ? ctx.params
        : ctx.request.body;
    const { value, error } = schema.validate(input, {
      abortEarly: false,
      stripUnknown: true,
      convert: true,
    });
    if (error) {
      const details = error.details.map((item) => ({
        field: item.path.join('.'),
        message: item.message,
      }));
      const validationError = new Error('Validation failed');
      validationError.status = 400;
      validationError.details = details;
      throw validationError;
    }
    if (source === 'query') {
      ctx.validatedQuery = value;
    } else if (source === 'params') {
      ctx.params = value;
    } else {
      ctx.validatedBody = value;
    }
    await next();
  };
}

module.exports = { validate };
