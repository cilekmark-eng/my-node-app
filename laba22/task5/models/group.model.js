const { GROUP_PATTERN, validationError } = require('./student.model');

const validate = (data) => {
  if (!data || typeof data !== 'object' || typeof data.name !== 'string' || !GROUP_PATTERN.test(data.name.trim())) {
    throw validationError('group name must match the format ББМО-XX-XX');
  }
  return { name: data.name.trim() };
};

module.exports = { validate };
