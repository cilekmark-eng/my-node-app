const REQUIRED = ['name', 'group_name', 'course', 'grade'];
const EMAIL = /^.+@.+\..+$/;

function validate(data, options = {}) {
  const errors = [];
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return ['document must be an object'];
  }
  if (!options.partial) {
    for (const field of REQUIRED) {
      if (data[field] === undefined || data[field] === null) {
        errors.push(field + ' is required');
      }
    }
  }
  if (data.name !== undefined && (typeof data.name !== 'string' || data.name.trim().length < 2)) {
    errors.push('name must be a string of at least 2 characters');
  }
  if (data.group_name !== undefined && (typeof data.group_name !== 'string' || data.group_name.length < 3)) {
    errors.push('group_name must be a string of at least 3 characters');
  }
  if (data.course !== undefined && (!Number.isInteger(data.course) || data.course < 1 || data.course > 6)) {
    errors.push('course must be an integer from 1 to 6');
  }
  if (data.grade !== undefined && (typeof data.grade !== 'number' || Number.isNaN(data.grade) || data.grade < 0 || data.grade > 5)) {
    errors.push('grade must be a number from 0 to 5');
  }
  if (data.email !== undefined && (typeof data.email !== 'string' || !EMAIL.test(data.email))) {
    errors.push('email has an invalid format');
  }
  return errors;
}

function normalize(data) {
  const document = {};
  if (data.name !== undefined) document.name = String(data.name).trim();
  if (data.group_name !== undefined) document.group_name = data.group_name;
  if (data.course !== undefined) document.course = data.course;
  if (data.grade !== undefined) document.grade = data.grade;
  if (data.email !== undefined) document.email = data.email;
  if (data.skills !== undefined) document.skills = data.skills;
  if (data.created_at instanceof Date) document.created_at = data.created_at;
  return document;
}

module.exports = { validate, normalize, REQUIRED };
