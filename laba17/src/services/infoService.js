'use strict';

const GROUP = 'ББМО-01-23';
// ФИО можно переопределить переменной окружения STUDENT_NAME.
const STUDENT = process.env.STUDENT_NAME || '[Ваше ФИО]';

function getInfo() {
  return {
    group: GROUP,
    student: STUDENT,
    lab: '№17',
    date: new Date().toISOString().slice(0, 10),
  };
}

module.exports = { getInfo };
