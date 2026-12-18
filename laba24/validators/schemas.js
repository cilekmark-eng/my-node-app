'use strict';

const Joi = require('joi');

const GROUP_PATTERN = /^ББМО-\d{2}-\d{2}$/;

const required = { 'any.required': 'поле обязательно', 'string.empty': 'поле обязательно' };

const name = Joi.string().min(2).max(100).messages({
  'string.min': 'минимум 2 символа',
  'string.max': 'максимум 100 символов',
  ...required,
});

const email = Joi.string().email({ tlds: false }).lowercase().messages({
  'string.email': 'неверный формат',
  ...required,
});

const groupName = Joi.string().pattern(GROUP_PATTERN).messages({
  'string.pattern.base': 'формат ББМО-XX-XX',
  ...required,
});

const age = Joi.number().integer().min(16).max(100).messages({
  'number.base': 'должно быть числом',
  'number.min': 'минимум 16',
  'number.max': 'максимум 100',
});

const course = Joi.number().integer().min(1).max(4).messages({
  'number.base': 'должно быть числом',
  'number.min': 'минимум 1',
  'number.max': 'максимум 4',
});

const password = Joi.string().min(6).max(128).messages({
  'string.min': 'минимум 6 символов',
  'string.max': 'максимум 128 символов',
});

const idParam = Joi.object({
  id: Joi.string().min(1).max(64).required().messages(required),
});

const createUser = Joi.object({
  name: name.required(),
  email: email.required(),
  group_name: groupName.required(),
  age,
  course,
  password,
});

const updateUser = Joi.object({
  name,
  email,
  group_name: groupName,
  age,
  course,
  password,
}).min(1).messages({ 'object.min': 'нужно передать хотя бы одно поле' });

const sortValues = ['name', '-name', 'age', '-age', 'course', '-course', 'created_at', '-created_at'];

const userQuery = Joi.object({
  page: Joi.number().integer().min(1).default(1).messages({
    'number.base': 'должно быть числом',
    'number.min': 'должно быть больше 0',
  }),
  limit: Joi.number().integer().min(1).max(100).default(10).messages({
    'number.base': 'должно быть числом',
    'number.max': 'максимум 100',
  }),
  group_name: Joi.string().pattern(GROUP_PATTERN).messages({ 'string.pattern.base': 'формат ББМО-XX-XX' }),
  course,
  age_min: Joi.number().integer().min(0),
  age_max: Joi.number().integer().min(0),
  sort: Joi.string().valid(...sortValues).default('name').messages({ 'any.only': 'недопустимое поле сортировки' }),
  search: Joi.string().min(1).max(100),
}).custom((value, helpers) => {
  if (value.age_min != null && value.age_max != null && value.age_min > value.age_max) {
    return helpers.error('any.invalid', { message: 'age_min не может быть больше age_max' });
  }
  return value;
}).messages({ 'any.invalid': 'age_min не может быть больше age_max' });

const searchQuery = Joi.object({
  q: Joi.string().min(1).max(100).required().messages(required),
  limit: Joi.number().integer().min(1).max(100).default(20),
});

const register = Joi.object({
  name: name.required(),
  email: email.required(),
  password: password.required(),
  group_name: groupName,
  age,
  course,
});

const login = Joi.object({
  email: email.required(),
  password: Joi.string().required().messages(required),
});

const refresh = Joi.object({
  refreshToken: Joi.string().required().messages(required),
});

module.exports = {
  idParam,
  createUser,
  updateUser,
  userQuery,
  searchQuery,
  register,
  login,
  refresh,
};
