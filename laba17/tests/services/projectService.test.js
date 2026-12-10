'use strict';

const projectService = require('../../src/services/projectService');

describe('projectService.init', () => {
  test('нормализует данные проекта', () => {
    const result = projectService.init({
      name: 'app',
      type: 'cli',
      options: ['TypeScript'],
      git: true,
    });

    expect(result.typeLabel).toBe('CLI-утилита');
    expect(result.options).toEqual(['TypeScript']);
    expect(result.git).toBe(true);
  });

  test('выбрасывает ошибку при неизвестном типе', () => {
    expect(() => projectService.init({ name: 'app', type: 'zzz' })).toThrow(
      /недопустимый тип проекта/
    );
  });
});
