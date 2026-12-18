'use strict';

require('dotenv').config({ quiet: true });

const { connect, close } = require('../db');
const User = require('../models/user');
const AuthService = require('../services/authService');

async function migrate() {
  await connect();
  await User.ensureIndexes();
  await AuthService.ensureIndexes();
  console.log('[MIGRATION] индексы users и sessions созданы');
  await close();
}

migrate().catch((error) => {
  console.error(error);
  process.exit(1);
});
