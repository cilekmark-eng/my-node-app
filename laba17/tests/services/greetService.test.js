'use strict';

const greetService = require('../../src/services/greetService');

describe('greetService', () => {
  test('формирует приветствие с именем', () => {
    expect(greetService.greet('Иван')).toBe(
      'Привет, Иван! Добро пожаловать в CLI-приложение группы ББМО-01-23.'
    );
  });

  test('выбрасывает ошибку, если имя не указано', () => {
    expect(() => greetService.greet('')).toThrow('не указано имя пользователя');
  });
});
