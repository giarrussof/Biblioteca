/**
 * Chicago Manual of Style 17th Edition — Author-Date & Notes-Bibliography
 * Deterministic citation generator from structured bibliographic data.
 *
 * Generates both formats:
 * - Bibliography (Notes-Bibliography): Cognome, Nome. Titolo. Luogo: Editore, Anno.
 * - In-text (Author-Date): (Cognome Anno)
 */

/**
 * Generate a full Chicago bibliography entry.
 * @param {Object} book - { title, authors[], publisher, year, place, isbn }
 * @returns {string} Chicago 17th bibliography-style citation
 */
export function chicagoBibliography(book) {
  const parts = [];

  // Authors
  if (book.authors && book.authors.length > 0) {
    const formatted = formatAuthorsChicago(book.authors);
    parts.push(formatted);
  }

  // Title (italicized in display — we use plain text here, user can format)
  if (book.title) {
    let title = book.title.trim();
    // Ensure title ends with a period only if it doesn't end with punctuation
    if (!/[.!?]$/.test(title)) {
      title += '.';
    }
    parts.push(title);
  }

  // Place: Publisher, Year.
  const pubParts = [];
  if (book.place) pubParts.push(book.place.trim());
  if (book.publisher) pubParts.push(book.publisher.trim());

  if (pubParts.length > 0 && book.year) {
    parts.push(`${pubParts.join(': ')}, ${book.year}.`);
  } else if (pubParts.length > 0) {
    parts.push(`${pubParts.join(': ')}.`);
  } else if (book.year) {
    parts.push(`${book.year}.`);
  }

  let citation = parts.join(' ');

  // Clean up double periods
  citation = citation.replace(/\.\./g, '.');

  return citation;
}

/**
 * Generate a short in-text citation (Author-Date style).
 * @param {Object} book
 * @returns {string} e.g. "(Eco 1980)" or "(Eco e Calvino 1980)"
 */
export function chicagoInText(book) {
  const authors = book.authors || [];
  const year = book.year || 's.d.';

  if (authors.length === 0) {
    // Use title fragment
    const shortTitle = (book.title || 'Senza titolo').split(/[:.]/)[0].trim();
    return `(${shortTitle} ${year})`;
  }

  const surnames = authors.map(a => extractSurname(a));

  if (surnames.length === 1) {
    return `(${surnames[0]} ${year})`;
  } else if (surnames.length === 2) {
    return `(${surnames[0]} e ${surnames[1]} ${year})`;
  } else {
    return `(${surnames[0]} et al. ${year})`;
  }
}

/**
 * Format author list per Chicago rules:
 * 1 author: Cognome, Nome.
 * 2 authors: Cognome, Nome, e Nome Cognome.
 * 3+ authors: Cognome, Nome, Nome Cognome, e Nome Cognome.
 * In bibliography, first author is inverted, rest are natural order.
 */
function formatAuthorsChicago(authors) {
  if (!authors || authors.length === 0) return '';

  const cleaned = authors.map(a => a.trim()).filter(Boolean);
  if (cleaned.length === 0) return '';

  // Invert first author: "Nome Cognome" -> "Cognome, Nome"
  const first = invertName(cleaned[0]);

  if (cleaned.length === 1) {
    return ensureEnds(first, '.');
  }

  if (cleaned.length === 2) {
    return ensureEnds(`${first}, e ${cleaned[1]}`, '.');
  }

  // 3+ authors
  const middle = cleaned.slice(1, -1).join(', ');
  const last = cleaned[cleaned.length - 1];
  return ensureEnds(`${first}, ${middle}, e ${last}`, '.');
}

/**
 * Invert "Nome Cognome" to "Cognome, Nome".
 * Handles:
 * - "Umberto Eco" → "Eco, Umberto"
 * - "Eco, Umberto" → "Eco, Umberto" (already inverted)
 * - "Jean-Luc Godard" → "Godard, Jean-Luc"
 * - "Eco" → "Eco" (single name)
 * - "Nome Cognome (a cura di)" → "Cognome, Nome, a cura di"
 */
function invertName(name) {
  if (!name) return '';

  // Check if already in "Cognome, Nome" format
  if (name.includes(',')) return name;

  // Handle editor markers
  let suffix = '';
  const editorPatterns = [
    /\s*\(a cura di\)\s*$/i,
    /\s*,?\s*a cura di\s*$/i,
    /\s*,?\s*ed\.\s*$/i,
    /\s*,?\s*eds?\.\s*$/i,
    /\s*\(dir\.\)\s*$/i,
  ];

  for (const pattern of editorPatterns) {
    if (pattern.test(name)) {
      name = name.replace(pattern, '').trim();
      suffix = ', a cura di';
      break;
    }
  }

  const parts = name.trim().split(/\s+/);

  if (parts.length === 1) {
    return parts[0] + suffix;
  }

  // Last word is surname, rest is given name
  const surname = parts[parts.length - 1];
  const givenName = parts.slice(0, -1).join(' ');

  return `${surname}, ${givenName}${suffix}`;
}

/**
 * Extract surname from a name string.
 */
function extractSurname(name) {
  if (!name) return '';

  // Remove editor markers
  let clean = name.replace(/\s*\(.*?\)\s*$/g, '').replace(/,?\s*(a cura di|ed\.|eds\.|dir\.)\s*$/i, '').trim();

  // If "Cognome, Nome" format
  if (clean.includes(',')) {
    return clean.split(',')[0].trim();
  }

  // If "Nome Cognome" format — last word
  const parts = clean.split(/\s+/);
  return parts[parts.length - 1];
}

function ensureEnds(str, char) {
  str = str.trim();
  if (str.endsWith(char)) return str;
  // Remove trailing comma or semicolon before adding period
  str = str.replace(/[,;]\s*$/, '');
  return str + char;
}
