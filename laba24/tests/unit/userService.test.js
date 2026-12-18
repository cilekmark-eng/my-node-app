'use strict';

jest.mock('../../models/user');
jest.mock('../../notifications');

const User = require('../../models/user');
const notifications = require('../../notifications');
const UserService = require('../../services/userService');

describe('UserService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('list возвращает данные и пагинацию', async () => {
    User.findAll.mockResolvedValue({ items: [{ name: 'A' }], total: 11 });
    const result = await UserService.list({ page: 2, limit: 5, sort: '-age' });
    expect(User.findAll).toHaveBeenCalledWith(expect.objectContaining({
      skip: 5,
      limit: 5,
      sort: { age: -1 },
    }));
    expect(result.pagination).toEqual({ total: 11, page: 2, limit: 5, pages: 3 });
  });

  test('list применяет фильтры по группе, курсу и возрасту', async () => {
    User.findAll.mockResolvedValue({ items: [], total: 0 });
    await UserService.list({ group_name: 'ББМО-01-23', course: 2, age_min: 18, age_max: 25 });
    const { filter } = User.findAll.mock.calls[0][0];
    expect(filter.group_name).toBe('ББМО-01-23');
    expect(filter.course).toBe(2);
    expect(filter.age).toEqual({ $gte: 18, $lte: 25 });
  });

  test('get выбрасывает 404 для отсутствующего пользователя', async () => {
    User.findById.mockResolvedValue(null);
    await expect(UserService.get('999')).rejects.toMatchObject({ status: 404 });
  });

  test('create проверяет уникальность email', async () => {
    User.findByEmail.mockResolvedValue({ email: 'a@a.ru' });
    await expect(UserService.create({ email: 'a@a.ru' })).rejects.toMatchObject({ status: 409 });
  });

  test('create хэширует пароль и отправляет уведомление', async () => {
    User.findByEmail.mockResolvedValue(null);
    User.create.mockImplementation(async (data) => ({ _id: '1', email: data.email, hasHash: Boolean(data.passwordHash) }));
    const result = await UserService.create({ name: 'A', email: 'a@a.ru', password: 'secret1' });
    expect(result.hasHash).toBe(true);
    expect(notifications.broadcast).toHaveBeenCalledWith(expect.objectContaining({ type: 'user.created' }));
  });

  test('update проверяет существование и уникальность нового email', async () => {
    User.findById.mockResolvedValue({ email: 'old@a.ru' });
    User.findByEmail.mockResolvedValue({ email: 'new@a.ru' });
    await expect(UserService.update('1', { email: 'new@a.ru' })).rejects.toMatchObject({ status: 409 });
  });

  test('update выбрасывает 404, если пользователь исчез', async () => {
    User.findById.mockResolvedValue({ email: 'old@a.ru' });
    User.update.mockResolvedValue(null);
    await expect(UserService.update('1', { age: 20 })).rejects.toMatchObject({ status: 404 });
  });

  test('remove запрещает удаление чужого пользователя', async () => {
    User.findById.mockResolvedValue({ email: 'a@a.ru' });
    await expect(UserService.remove('1', { role: 'user', email: 'b@b.ru' })).rejects.toMatchObject({ status: 403 });
  });

  test('remove разрешает владельцу и админу', async () => {
    User.findById.mockResolvedValue({ email: 'a@a.ru' });
    User.delete.mockResolvedValue(true);
    const owner = await UserService.remove('1', { role: 'user', email: 'a@a.ru' });
    expect(owner).toEqual({ deleted: true, id: '1' });
    const admin = await UserService.remove('1', { role: 'admin', email: 'x@x.ru' });
    expect(admin.deleted).toBe(true);
  });

  test('search возвращает found и data', async () => {
    User.search.mockResolvedValue([{ name: 'Иван', score: 1.5 }]);
    const result = await UserService.search('Иван', 10);
    expect(result.found).toBe(1);
    expect(User.search).toHaveBeenCalledWith('Иван', 10);
  });

  test('exportCsv формирует CSV с заголовком', async () => {
    User.findAll.mockResolvedValue({ items: [{ name: 'Иван', email: 'i@i.ru', group_name: 'ББМО-01-23' }], total: 1 });
    const { csv } = await UserService.exportCsv({});
    expect(csv.split('\n')[0]).toContain('name,email');
    expect(csv).toContain('Иван');
  });
});
