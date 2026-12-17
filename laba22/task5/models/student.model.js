const GROUP_PATTERN = /^(ББМО|BBMO)-\d{2}-\d{2}$/u;

const SORTS = {
  id_asc: 'id ASC',
  id_desc: 'id DESC',
  name_asc: 'name ASC',
  name_desc: 'name DESC',
  grade_asc: 'grade ASC',
  grade_desc: 'grade DESC',
  created_at_asc: 'created_at ASC',
  created_at_desc: 'created_at DESC',
};

const validationError = (message) => {
  const error = new Error(message);
  error.code = 'VALIDATION_ERROR';
  return error;
};

const notFoundError = (message) => {
  const error = new Error(message);
  error.code = 'NOT_FOUND';
  return error;
};

const parseId = (value) => {
  const id = Number(value);
  if (!Number.isInteger(id) || id <= 0) {
    throw validationError('id must be a positive integer');
  }
  return id;
};

const parseName = (value) => {
  if (typeof value !== 'string') {
    throw validationError('name is required');
  }
  const name = value.trim();
  if (name.length < 2 || name.length > 100) {
    throw validationError('name must contain from 2 to 100 characters');
  }
  return name;
};

const parseGroupName = (value) => {
  if (typeof value !== 'string' || !GROUP_PATTERN.test(value.trim())) {
    throw validationError('group_name must match the format ББМО-XX-XX');
  }
  return value.trim();
};

const parseCourse = (value) => {
  const course = Number(value);
  if (!Number.isInteger(course) || course < 1 || course > 4) {
    throw validationError('course must be an integer from 1 to 4');
  }
  return course;
};

const parseGrade = (value) => {
  if (value === null || value === undefined || value === '') {
    return null;
  }
  const grade = Number(value);
  if (Number.isNaN(grade) || grade < 0 || grade > 5) {
    throw validationError('grade must be between 0 and 5 or NULL');
  }
  return grade;
};

const validate = (data) => {
  if (!data || typeof data !== 'object') {
    throw validationError('request body must be a JSON object');
  }
  return {
    name: parseName(data.name),
    group_name: parseGroupName(data.group_name),
    course: parseCourse(data.course),
    grade: parseGrade(data.grade),
  };
};

const validatePartial = (data) => {
  if (!data || typeof data !== 'object') {
    throw validationError('request body must be a JSON object');
  }
  const payload = {};
  if (data.name !== undefined) {
    payload.name = parseName(data.name);
  }
  if (data.group_name !== undefined) {
    payload.group_name = parseGroupName(data.group_name);
  }
  if (data.course !== undefined) {
    payload.course = parseCourse(data.course);
  }
  if (data.grade !== undefined) {
    payload.grade = parseGrade(data.grade);
  }
  if (Object.keys(payload).length === 0) {
    throw validationError('no fields to update');
  }
  return payload;
};

const parseListOptions = (query) => {
  const options = {
    limit: query.limit !== undefined ? Number(query.limit) : 10,
    offset: query.offset !== undefined ? Number(query.offset) : 0,
  };
  if (!Number.isInteger(options.limit) || options.limit <= 0 || options.limit > 1000) {
    throw validationError('limit must be an integer from 1 to 1000');
  }
  if (!Number.isInteger(options.offset) || options.offset < 0) {
    throw validationError('offset must be a non-negative integer');
  }
  if (query.group_name !== undefined) {
    options.group_name = parseGroupName(query.group_name);
  }
  if (query.course !== undefined) {
    options.course = parseCourse(query.course);
  }
  if (query.grade_min !== undefined) {
    options.grade_min = parseGrade(query.grade_min);
  }
  if (query.grade_max !== undefined) {
    options.grade_max = parseGrade(query.grade_max);
  }
  options.sort = query.sort !== undefined ? query.sort : 'id_asc';
  if (!Object.prototype.hasOwnProperty.call(SORTS, options.sort)) {
    throw validationError(`sort must be one of: ${Object.keys(SORTS).join(', ')}`);
  }
  return options;
};

module.exports = {
  GROUP_PATTERN,
  SORTS,
  validate,
  validatePartial,
  parseListOptions,
  parseId,
  validationError,
  notFoundError,
};
