// Генерация тестовых книг на основе номера группы (детерминированно: одна группа -> одни данные)
const GENRES = ['роман', 'фантастика', 'детектив', 'фэнтези', 'поэзия', 'история', 'научпоп'];

function hashStr(s) {
  let h = 1779033703 ^ s.length;
  for (let i = 0; i < s.length; i++) {
    h = Math.imul(h ^ s.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return h >>> 0;
}

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const AUTHORS = ['Лев Толстой', 'Фёдор Достоевский', 'Антон Чехов', 'Михаил Булгаков', 'Александр Пушкин', 'Иван Тургенев',
  'Николай Гоголь', 'Иван Бунин', 'Аркадий Стругацкий', 'Борис Стругацкий', 'Рэй Брэдбери', 'Айзек Азимов',
  'Агата Кристи', 'Артур Конан Дойл', 'Джордж Оруэлл', 'Станислав Лем', 'Ольга Громова', 'Мария Лебедева',
  'Сергей Орлов', 'Елена Волкова'];
// прилагательные в трёх родах: [м, ж, ср]
const ADJ = [['Тихий', 'Тихая', 'Тихое'], ['Забытый', 'Забытая', 'Забытое'], ['Последний', 'Последняя', 'Последнее'], ['Тёмный', 'Тёмная', 'Тёмное'],
  ['Северный', 'Северная', 'Северное'], ['Далёкий', 'Далёкая', 'Далёкое'], ['Старый', 'Старая', 'Старое'], ['Золотой', 'Золотая', 'Золотое'],
  ['Холодный', 'Холодная', 'Холодное'], ['Новый', 'Новая', 'Новое'], ['Ночной', 'Ночная', 'Ночное']];
// существительные с родом: 0 — м, 1 — ж, 2 — ср
const NOUN = [['город', 0], ['остров', 0], ['путь', 0], ['сад', 0], ['дом', 0], ['берег', 0], ['мост', 0], ['лес', 0], ['поезд', 0], ['маяк', 0],
  ['ветер', 0], ['зеркало', 2], ['река', 1], ['дорога', 1], ['башня', 1], ['письмо', 2], ['море', 2], ['ночь', 1]];
const NOUN2 = ['рассвета', 'памяти', 'теней', 'времени', 'осени', 'тишины', 'надежды', 'зимы', 'звёзд', 'вечности'];

function isbn13(prefix12) {
  let sum = 0;
  for (let i = 0; i < 12; i++) sum += Number(prefix12[i]) * (i % 2 === 0 ? 1 : 3);
  return prefix12 + String((10 - (sum % 10)) % 10);
}

function generateBooks(count, group) {
  const rnd = mulberry32(hashStr(group));
  const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
  const maxYear = 2000 + Number(group.split('-')[2] || 23); // год набора группы — верхняя граница годов издания
  const usedIsbn = new Set(), usedTitles = new Set();
  const books = [];

  while (books.length < count) {
    const [noun, gender] = pick(NOUN);
    const adj = pick(ADJ)[gender];
    const title = rnd() < 0.5
      ? `${adj} ${noun}`
      : `${noun[0].toUpperCase()}${noun.slice(1)} ${pick(NOUN2)}`;
    const author = pick(AUTHORS);
    const key = `${title}|${author}`;
    if (usedTitles.has(key)) continue;
    usedTitles.add(key);

    let isbn;
    do {
      let body = '978';
      for (let i = 0; i < 9; i++) body += Math.floor(rnd() * 10);
      isbn = isbn13(body);
    } while (usedIsbn.has(isbn));
    usedIsbn.add(isbn);

    const copies = 1 + Math.floor(rnd() * 5);
    const borrowed = Math.floor(rnd() * (copies + 1));
    books.push({
      id: books.length + 1,
      title: title[0].toUpperCase() + title.slice(1),
      author,
      year: 1850 + Math.floor(rnd() * (maxYear - 1850 + 1)),
      genre: pick(GENRES),
      isbn,
      copies,
      borrowed,
      reviews: [],
    });
  }
  return books;
}

module.exports = { generateBooks, GENRES, isbn13 };
