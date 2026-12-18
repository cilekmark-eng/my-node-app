'use strict';

const GROUP = 'ББМО-01-23';
const GROUP_HEADER = 'BBMO-01-23';
const DB_NAME = process.env.DB_NAME || 'bbmo_01_23';
const PORT = Number(process.env.PORT || 3000);

module.exports = { GROUP, GROUP_HEADER, DB_NAME, PORT };
