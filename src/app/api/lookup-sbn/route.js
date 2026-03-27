import { NextResponse } from 'next/server';

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const isbn = searchParams.get('isbn');

  if (!isbn) {
    return NextResponse.json({ error: 'ISBN mancante' }, { status: 400 });
  }

  try {
    // SBN OPAC SRU endpoint
    const sruUrl = `http://opac.sbn.it/opacsbn/sru?version=1.1&operation=searchRetrieve&query=isbn%3D${isbn}&maximumRecords=1&recordSchema=unimarcxml`;

    const res = await fetch(sruUrl, {
      headers: { 'Accept': 'application/xml' },
      signal: AbortSignal.timeout(8000),
    });

    if (!res.ok) {
      return NextResponse.json({ found: false });
    }

    const xml = await res.text();

    // Parse UNIMARC XML response
    const result = parseUnimarcResponse(xml, isbn);

    if (result) {
      return NextResponse.json({ found: true, ...result });
    }

    return NextResponse.json({ found: false });
  } catch (e) {
    console.error('SBN lookup error:', e);
    return NextResponse.json({ found: false });
  }
}

function parseUnimarcResponse(xml, isbn) {
  // Extract number of records
  const countMatch = xml.match(/<srw:numberOfRecords>(\d+)<\/srw:numberOfRecords>/);
  if (!countMatch || countMatch[1] === '0') return null;

  // Helper to extract UNIMARC fields
  function extractField(tag, subfield) {
    // Pattern: <slim:datafield tag="TAG" ...><slim:subfield code="SUBFIELD">VALUE</slim:subfield>
    const fieldRegex = new RegExp(
      `<slim:datafield[^>]*tag="${tag}"[^>]*>([\\s\\S]*?)<\\/slim:datafield>`,
      'g'
    );
    const matches = [...xml.matchAll(fieldRegex)];
    const results = [];

    for (const match of matches) {
      const subfieldRegex = new RegExp(
        `<slim:subfield[^>]*code="${subfield}"[^>]*>([^<]+)<\\/slim:subfield>`,
        'g'
      );
      const subMatches = [...match[1].matchAll(subfieldRegex)];
      for (const sub of subMatches) {
        results.push(sub[1].trim());
      }
    }
    return results;
  }

  // Title: field 200, subfield $a
  const titles = extractField('200', 'a');
  const title = titles[0] || '';

  // Subtitle: field 200, subfield $e
  const subtitles = extractField('200', 'e');

  // Authors: field 700 $a (surname) + $b (name), then 701 for co-authors
  const authorSurnames700 = extractField('700', 'a');
  const authorNames700 = extractField('700', 'b');
  const authorSurnames701 = extractField('701', 'a');
  const authorNames701 = extractField('701', 'b');

  const authors = [];
  for (let i = 0; i < Math.max(authorSurnames700.length, authorNames700.length); i++) {
    const surname = authorSurnames700[i] || '';
    const name = authorNames700[i] || '';
    if (surname || name) {
      authors.push(`${name} ${surname}`.trim());
    }
  }
  for (let i = 0; i < Math.max(authorSurnames701.length, authorNames701.length); i++) {
    const surname = authorSurnames701[i] || '';
    const name = authorNames701[i] || '';
    if (surname || name) {
      authors.push(`${name} ${surname}`.trim());
    }
  }

  // Publisher: field 210, subfield $c
  const publishers = extractField('210', 'c');
  const publisher = publishers[0] || '';

  // Year: field 210, subfield $d
  const dates = extractField('210', 'd');
  let year = null;
  if (dates[0]) {
    const yearMatch = dates[0].match(/\d{4}/);
    if (yearMatch) year = parseInt(yearMatch[0]);
  }

  // Place: field 210, subfield $a
  const places = extractField('210', 'a');

  if (!title) return null;

  return {
    title: cleanTitle(title),
    subtitle: subtitles[0] ? cleanTitle(subtitles[0]) : '',
    authors,
    publisher: cleanPublisher(publisher),
    year,
    place: places[0] ? cleanTitle(places[0]) : '',
    isbn,
    source: 'opac_sbn',
  };
}

function cleanTitle(s) {
  // Remove trailing punctuation artifacts from UNIMARC
  return s.replace(/\s*[/:;,.\s]+$/, '').trim();
}

function cleanPublisher(s) {
  return s.replace(/^\s*[;:]\s*/, '').replace(/\s*[,;]\s*$/, '').trim();
}
