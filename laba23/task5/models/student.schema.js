module.exports = {
  bsonType: 'object',
  required: ['name', 'group_name', 'course', 'grade'],
  additionalProperties: true,
  properties: {
    name: { bsonType: 'string', minLength: 2, maxLength: 120 },
    group_name: { bsonType: 'string', minLength: 3 },
    course: { bsonType: ['int', 'double', 'long'], minimum: 1, maximum: 6 },
    grade: { bsonType: ['int', 'double', 'long'], minimum: 0, maximum: 5 },
    email: { bsonType: 'string', pattern: '^.+@.+\\..+$' },
    created_at: { bsonType: 'date' },
    updated_at: { bsonType: 'date' },
    skills: { bsonType: 'array' },
  },
};
