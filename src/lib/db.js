import Dexie from 'dexie';

const db = new Dexie('BibliotecaDB');

db.version(1).stores({
  books: '++id, title, isbn, *authors, publisher, year, room, shelf, createdAt',
  settings: 'key',
});

export default db;

export async function addBook(book) {
  return db.books.add({
    ...book,
    createdAt: new Date().toISOString(),
  });
}

export async function updateBook(id, changes) {
  return db.books.update(id, changes);
}

export async function deleteBook(id) {
  return db.books.delete(id);
}

export async function getBook(id) {
  return db.books.get(id);
}

export async function getAllBooks() {
  return db.books.orderBy('createdAt').reverse().toArray();
}

export async function searchBooks(query) {
  const q = query.toLowerCase().trim();
  if (!q) return getAllBooks();
  
  const all = await db.books.toArray();
  return all.filter(book => {
    const titleMatch = (book.title || '').toLowerCase().includes(q);
    const authorMatch = (book.authors || []).some(a => a.toLowerCase().includes(q));
    const isbnMatch = (book.isbn || '').includes(q);
    const publisherMatch = (book.publisher || '').toLowerCase().includes(q);
    return titleMatch || authorMatch || isbnMatch || publisherMatch;
  });
}

export async function getBooksByRoom(room) {
  return db.books.where('room').equals(room).toArray();
}

export async function getAllRooms() {
  const books = await db.books.toArray();
  const rooms = [...new Set(books.map(b => b.room).filter(Boolean))];
  return rooms.sort();
}

export async function getAllShelves(room) {
  const books = room
    ? await db.books.where('room').equals(room).toArray()
    : await db.books.toArray();
  const shelves = [...new Set(books.map(b => b.shelf).filter(Boolean))];
  return shelves.sort();
}

export async function getAuthorSuggestions() {
  const books = await db.books.toArray();
  const authors = new Set();
  books.forEach(b => (b.authors || []).forEach(a => authors.add(a)));
  return [...authors].sort();
}

export async function getPublisherSuggestions() {
  const books = await db.books.toArray();
  const publishers = [...new Set(books.map(b => b.publisher).filter(Boolean))];
  return publishers.sort();
}

export async function getRoomSuggestions() {
  return getAllRooms();
}

export async function getShelfSuggestions() {
  const books = await db.books.toArray();
  const shelves = [...new Set(books.map(b => b.shelf).filter(Boolean))];
  return shelves.sort();
}

export async function getStats() {
  const books = await db.books.toArray();
  const rooms = [...new Set(books.map(b => b.room).filter(Boolean))];
  const authors = new Set();
  books.forEach(b => (b.authors || []).forEach(a => authors.add(a)));
  
  return {
    totalBooks: books.length,
    totalRooms: rooms.length,
    totalAuthors: authors.size,
    withIsbn: books.filter(b => b.isbn).length,
    withCover: books.filter(b => b.coverUrl).length,
  };
}

export async function exportAllBooks() {
  const books = await db.books.toArray();
  return JSON.stringify(books, null, 2);
}

export async function importBooks(jsonString) {
  const books = JSON.parse(jsonString);
  if (!Array.isArray(books)) throw new Error('Il formato non è valido');
  
  let imported = 0;
  for (const book of books) {
    const { id, ...rest } = book;
    await db.books.add({
      ...rest,
      createdAt: rest.createdAt || new Date().toISOString(),
    });
    imported++;
  }
  return imported;
}

// Settings helpers
export async function getSetting(key) {
  const row = await db.settings.get(key);
  return row ? row.value : null;
}

export async function setSetting(key, value) {
  return db.settings.put({ key, value });
}
