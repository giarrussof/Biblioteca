const OPEN_LIBRARY_API = 'https://openlibrary.org';
const GOOGLE_BOOKS_API = 'https://www.googleapis.com/books/v1/volumes';

/**
 * Lookup ISBN across multiple sources in order:
 * 1. Google Books (best Italian coverage among free APIs)
 * 2. OPAC SBN (Italian national catalog, via server-side proxy)
 * 3. OpenLibrary (good international fallback)
 */
export async function lookupByISBN(isbn) {
  const cleaned = isbn.replace(/[-\s]/g, '');

  // 1. Google Books
  try {
    const result = await fetchGoogleBooks(cleaned);
    if (result && result.title) return result;
  } catch (e) {
    console.warn('Google Books lookup failed:', e);
  }

  // 2. OPAC SBN
  try {
    const result = await fetchSBN(cleaned);
    if (result && result.title) return result;
  } catch (e) {
    console.warn('SBN lookup failed:', e);
  }

  // 3. OpenLibrary
  try {
    const result = await fetchOpenLibrary(cleaned);
    if (result && result.title) return result;
  } catch (e) {
    console.warn('OpenLibrary lookup failed:', e);
  }

  return null;
}

async function fetchSBN(isbn) {
  const res = await fetch(`/api/lookup-sbn?isbn=${isbn}`);
  if (!res.ok) return null;
  const data = await res.json();
  if (!data.found) return null;

  return {
    title: data.subtitle ? `${data.title}. ${data.subtitle}` : data.title,
    authors: data.authors || [],
    publisher: data.publisher || '',
    year: data.year || null,
    isbn,
    coverUrl: null,
    place: data.place || '',
    source: 'opac_sbn',
  };
}

async function fetchOpenLibrary(isbn) {
  const res = await fetch(`${OPEN_LIBRARY_API}/isbn/${isbn}.json`);
  if (!res.ok) return null;
  const data = await res.json();

  let authors = [];
  if (data.authors) {
    const authorPromises = data.authors.map(async (a) => {
      try {
        const authorRes = await fetch(`${OPEN_LIBRARY_API}${a.key}.json`);
        if (authorRes.ok) {
          const authorData = await authorRes.json();
          return authorData.name;
        }
      } catch (e) {}
      return null;
    });
    authors = (await Promise.all(authorPromises)).filter(Boolean);
  }

  let publisher = '';
  if (data.publishers && data.publishers.length > 0) {
    publisher = data.publishers[0];
  }

  let year = null;
  if (data.publish_date) {
    const match = data.publish_date.match(/\d{4}/);
    if (match) year = parseInt(match[0]);
  }

  const coverUrl = data.covers && data.covers.length > 0
    ? `https://covers.openlibrary.org/b/id/${data.covers[0]}-M.jpg`
    : null;

  return {
    title: data.title || '',
    authors,
    publisher,
    year,
    isbn,
    coverUrl,
    source: 'openlibrary',
  };
}

async function fetchGoogleBooks(isbn) {
  const res = await fetch(`${GOOGLE_BOOKS_API}?q=isbn:${isbn}&maxResults=1`);
  if (!res.ok) return null;
  const data = await res.json();
  if (!data.items || data.items.length === 0) return null;

  const vol = data.items[0].volumeInfo;

  return {
    title: vol.title || '',
    authors: vol.authors || [],
    publisher: vol.publisher || '',
    year: vol.publishedDate ? parseInt(vol.publishedDate.substring(0, 4)) : null,
    isbn,
    coverUrl: vol.imageLinks?.thumbnail?.replace('http://', 'https://') || null,
    source: 'googlebooks',
  };
}

export async function searchByTitle(title) {
  try {
    const res = await fetch(`${GOOGLE_BOOKS_API}?q=intitle:${encodeURIComponent(title)}&maxResults=5`);
    if (!res.ok) return [];
    const data = await res.json();
    if (!data.items) return [];

    return data.items.map(item => {
      const vol = item.volumeInfo;
      const identifiers = vol.industryIdentifiers || [];
      const isbn13 = identifiers.find(i => i.type === 'ISBN_13');
      const isbn10 = identifiers.find(i => i.type === 'ISBN_10');

      return {
        title: vol.title || '',
        authors: vol.authors || [],
        publisher: vol.publisher || '',
        year: vol.publishedDate ? parseInt(vol.publishedDate.substring(0, 4)) : null,
        isbn: isbn13?.identifier || isbn10?.identifier || '',
        coverUrl: vol.imageLinks?.thumbnail?.replace('http://', 'https://') || null,
        source: 'googlebooks',
      };
    });
  } catch (e) {
    console.warn('Title search failed:', e);
    return [];
  }
}

/**
 * OCR a cover photo using Tesseract.js (client-side, no API key needed).
 * Returns raw extracted text. Parsing into structured fields is best-effort.
 * @param {File} imageFile
 * @param {function} onProgress - optional progress callback (0-1)
 * @returns {Promise<string>} extracted text
 */
export async function ocrCoverPhoto(imageFile, onProgress) {
  const Tesseract = await import('tesseract.js');

  const result = await Tesseract.recognize(imageFile, 'ita+eng', {
    logger: (m) => {
      if (m.status === 'recognizing text' && onProgress) {
        onProgress(m.progress);
      }
    },
  });

  return result.data.text || '';
}
