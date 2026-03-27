'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { lookupByISBN, ocrCoverPhoto } from '@/lib/bookLookup';
import { chicagoBibliography } from '@/lib/chicagoCitation';
import { getAuthorSuggestions, getPublisherSuggestions, getRoomSuggestions, getShelfSuggestions } from '@/lib/db';

const EMPTY_BOOK = {
  title: '',
  authors: [''],
  publisher: '',
  year: '',
  isbn: '',
  room: '',
  shelf: '',
  coverUrl: '',
  notes: '',
  place: '',
};

export default function AddBookView({ onSave, showToast }) {
  const [mode, setMode] = useState('idle'); // idle | scanning | loading | form | ocr-review
  const [formData, setFormData] = useState({ ...EMPTY_BOOK });
  const [scannerReady, setScannerReady] = useState(false);
  const scannerRef = useRef(null);
  const scannerInstanceRef = useRef(null);
  const photoInputRef = useRef(null);
  const [loadingMessage, setLoadingMessage] = useState('Ricerca in corso...');
  const [loadingProgress, setLoadingProgress] = useState(0);
  const [ocrText, setOcrText] = useState('');
  const [chicagoPreview, setChicagoPreview] = useState('');

  // Suggestions
  const [authorSuggestions, setAuthorSuggestions] = useState([]);
  const [publisherSuggestions, setPublisherSuggestions] = useState([]);
  const [roomSuggestions, setRoomSuggestions] = useState([]);
  const [shelfSuggestions, setShelfSuggestions] = useState([]);

  useEffect(() => {
    loadSuggestions();
  }, []);

  const loadSuggestions = async () => {
    const [authors, publishers, rooms, shelves] = await Promise.all([
      getAuthorSuggestions(),
      getPublisherSuggestions(),
      getRoomSuggestions(),
      getShelfSuggestions(),
    ]);
    setAuthorSuggestions(authors);
    setPublisherSuggestions(publishers);
    setRoomSuggestions(rooms);
    setShelfSuggestions(shelves);
  };

  // Regenerate Chicago preview whenever relevant fields change
  useEffect(() => {
    const preview = chicagoBibliography({
      title: formData.title,
      authors: formData.authors.filter(a => a.trim()),
      publisher: formData.publisher,
      year: formData.year ? parseInt(formData.year) : null,
      place: formData.place,
    });
    setChicagoPreview(preview && formData.title.trim() ? preview : '');
  }, [formData.title, formData.authors, formData.publisher, formData.year, formData.place]);

  const stopScanner = useCallback(async () => {
    if (scannerInstanceRef.current) {
      try {
        await scannerInstanceRef.current.stop();
        scannerInstanceRef.current.clear();
      } catch (e) {}
      scannerInstanceRef.current = null;
    }
  }, []);

  const startScanner = useCallback(async () => {
    setMode('scanning');
    setScannerReady(false);
    const { Html5Qrcode } = await import('html5-qrcode');
    await new Promise(r => setTimeout(r, 300));
    const scanner = new Html5Qrcode('scanner-region');
    scannerInstanceRef.current = scanner;
    try {
      await scanner.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 280, height: 120 }, aspectRatio: 1.0, formatsToSupport: [0, 1, 2, 3, 4] },
        async (decodedText) => { await stopScanner(); handleISBNFound(decodedText); },
        () => {}
      );
      setScannerReady(true);
    } catch (err) {
      console.error('Scanner error:', err);
      showToast('Fotocamera non disponibile', 'error');
      setMode('idle');
    }
  }, [stopScanner, showToast]);

  const handleISBNFound = async (isbn) => {
    setMode('loading');
    setLoadingMessage('Ricerca in corso...');
    setLoadingProgress(0);
    try {
      const bookData = await lookupByISBN(isbn);
      if (bookData) {
        setFormData({
          ...EMPTY_BOOK,
          ...bookData,
          authors: bookData.authors.length > 0 ? bookData.authors : [''],
          year: bookData.year ? String(bookData.year) : '',
          place: bookData.place || '',
        });
        showToast(`Libro trovato (${bookData.source})`);
      } else {
        setFormData({ ...EMPTY_BOOK, isbn });
        showToast('ISBN non trovato — compila manualmente', 'error');
      }
    } catch (e) {
      setFormData({ ...EMPTY_BOOK, isbn });
      showToast('Errore nella ricerca', 'error');
    }
    setMode('form');
  };

  const handleManualISBN = async () => {
    if (!formData.isbn || formData.isbn.trim().length < 10) {
      showToast('Inserisci un ISBN valido', 'error');
      return;
    }
    await handleISBNFound(formData.isbn.trim());
  };

  // --- COVER PHOTO OCR ---
  const handlePhotoCapture = () => {
    photoInputRef.current?.click();
  };

  const handlePhotoSelected = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setMode('loading');
    setLoadingMessage('Lettura testo dalla copertina...');
    setLoadingProgress(0);

    try {
      const text = await ocrCoverPhoto(file, (p) => {
        setLoadingProgress(Math.round(p * 100));
      });

      if (text.trim()) {
        setOcrText(text.trim());
        setMode('ocr-review');
      } else {
        showToast('Nessun testo rilevato nella foto', 'error');
        setMode('idle');
      }
    } catch (err) {
      console.error('OCR error:', err);
      showToast('Errore nella lettura della foto', 'error');
      setMode('idle');
    }

    e.target.value = '';
  };

  const handleOcrConfirm = () => {
    // Try to extract a title from first meaningful line of OCR text
    const lines = ocrText.split('\n').map(l => l.trim()).filter(l => l.length > 2);
    setFormData({
      ...EMPTY_BOOK,
      title: lines[0] || '',
      // Put the full OCR text in notes so user can reference it while filling in
      notes: 'Testo OCR:\n' + ocrText,
    });
    setMode('form');
  };

  const handleSubmit = () => {
    if (!formData.title.trim()) {
      showToast('Il titolo è obbligatorio', 'error');
      return;
    }

    // Generate Chicago citation from structured fields
    const chicago = chicagoBibliography({
      title: formData.title.trim(),
      authors: formData.authors.map(a => a.trim()).filter(Boolean),
      publisher: formData.publisher.trim(),
      year: formData.year ? parseInt(formData.year) : null,
      place: formData.place.trim(),
    });

    const book = {
      title: formData.title.trim(),
      authors: formData.authors.map(a => a.trim()).filter(Boolean),
      publisher: formData.publisher.trim(),
      year: formData.year ? parseInt(formData.year) : null,
      isbn: formData.isbn.trim() || null,
      room: formData.room.trim(),
      shelf: formData.shelf.trim(),
      coverUrl: formData.coverUrl || null,
      notes: formData.notes.trim(),
      place: formData.place.trim(),
      chicago: chicago || null,
    };

    onSave(book);
    setFormData({ ...EMPTY_BOOK });
    setOcrText('');
    setMode('idle');
  };

  const handleCancel = async () => {
    await stopScanner();
    setFormData({ ...EMPTY_BOOK });
    setOcrText('');
    setMode('idle');
  };

  const updateField = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const updateAuthor = (index, value) => {
    setFormData(prev => {
      const authors = [...prev.authors];
      authors[index] = value;
      return { ...prev, authors };
    });
  };

  const addAuthor = () => {
    setFormData(prev => ({ ...prev, authors: [...prev.authors, ''] }));
  };

  const removeAuthor = (index) => {
    setFormData(prev => ({ ...prev, authors: prev.authors.filter((_, i) => i !== index) }));
  };

  // ===== IDLE MODE =====
  if (mode === 'idle') {
    return (
      <div className="px-5 pt-8">
        <h2 className="text-lg font-bold mb-1">Aggiungi libro</h2>
        <p className="text-xs mb-8" style={{ color: 'var(--color-text-secondary)' }}>
          Scansiona, fotografa la copertina o inserisci manualmente
        </p>

        {/* Scan ISBN */}
        <button
          onClick={startScanner}
          className="w-full py-5 rounded-2xl flex flex-col items-center gap-2 mb-3 active:scale-[0.98] transition-transform"
          style={{ backgroundColor: 'var(--color-accent)', color: '#fff' }}
        >
          <svg className="w-8 h-8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
            <path d="M3 7V5a2 2 0 0 1 2-2h2" /><path d="M17 3h2a2 2 0 0 1 2 2v2" />
            <path d="M21 17v2a2 2 0 0 1-2 2h-2" /><path d="M7 21H5a2 2 0 0 1-2-2v-2" />
            <line x1="7" y1="12" x2="17" y2="12" />
          </svg>
          <span className="text-sm font-semibold">Scansiona ISBN</span>
        </button>

        {/* Photo cover (OCR) */}
        <button
          onClick={handlePhotoCapture}
          className="w-full py-5 rounded-2xl flex flex-col items-center gap-2 mb-4 active:scale-[0.98] transition-transform"
          style={{ backgroundColor: 'var(--color-nav)', color: 'var(--color-nav-text)' }}
        >
          <svg className="w-8 h-8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
            <circle cx="12" cy="13" r="4" />
          </svg>
          <span className="text-sm font-semibold">Fotografa copertina</span>
          <span className="text-[10px] opacity-60">OCR · estrazione testo automatica</span>
        </button>
        <input ref={photoInputRef} type="file" accept="image/*" capture="environment" onChange={handlePhotoSelected} className="hidden" />

        {/* Manual ISBN */}
        <div className="flex gap-2 mb-6">
          <input
            type="text" inputMode="numeric" placeholder="Inserisci ISBN manualmente"
            value={formData.isbn} onChange={(e) => updateField('isbn', e.target.value)}
            className="flex-1 px-4 py-3 rounded-xl text-sm"
            style={{ backgroundColor: 'var(--color-surface)', border: '1px solid var(--color-border)', color: 'var(--color-text)' }}
          />
          <button onClick={handleManualISBN} className="px-4 py-3 rounded-xl text-sm font-medium"
            style={{ backgroundColor: 'var(--color-nav)', color: 'var(--color-nav-text)' }}>
            Cerca
          </button>
        </div>

        <div className="flex items-center gap-3 mb-6">
          <div className="flex-1 h-px" style={{ backgroundColor: 'var(--color-border)' }} />
          <span className="text-xs" style={{ color: 'var(--color-text-secondary)' }}>oppure</span>
          <div className="flex-1 h-px" style={{ backgroundColor: 'var(--color-border)' }} />
        </div>

        {/* Manual entry */}
        <button onClick={() => setMode('form')}
          className="w-full py-4 rounded-2xl text-sm font-medium active:scale-[0.98] transition-transform"
          style={{ backgroundColor: 'var(--color-surface)', border: '1px solid var(--color-border)', color: 'var(--color-text)' }}>
          ✏️ Inserimento manuale
        </button>
      </div>
    );
  }

  // ===== SCANNING MODE =====
  if (mode === 'scanning') {
    return (
      <div className="px-5 pt-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold">Scansiona</h2>
          <button onClick={handleCancel} className="text-sm font-medium px-3 py-1.5" style={{ color: 'var(--color-danger)' }}>Annulla</button>
        </div>
        <div id="scanner-region" ref={scannerRef} className="w-full rounded-2xl overflow-hidden" style={{ backgroundColor: 'var(--color-scanner-bg)', minHeight: '300px' }} />
        <p className="text-xs text-center mt-3" style={{ color: 'var(--color-text-secondary)' }}>
          {scannerReady ? 'Inquadra il codice a barre del libro' : 'Attivazione fotocamera...'}
        </p>
      </div>
    );
  }

  // ===== LOADING MODE =====
  if (mode === 'loading') {
    return (
      <div className="flex flex-col items-center justify-center py-20">
        <div className="w-8 h-8 border-2 border-current border-t-transparent rounded-full animate-spin mb-3" style={{ color: 'var(--color-accent)' }} />
        <p className="text-sm" style={{ color: 'var(--color-text-secondary)' }}>{loadingMessage}</p>
        {loadingProgress > 0 && loadingProgress < 100 && (
          <div className="w-48 h-1.5 rounded-full mt-3 overflow-hidden" style={{ backgroundColor: 'var(--color-border)' }}>
            <div className="h-full rounded-full transition-all" style={{ width: `${loadingProgress}%`, backgroundColor: 'var(--color-accent)' }} />
          </div>
        )}
      </div>
    );
  }

  // ===== OCR REVIEW MODE =====
  if (mode === 'ocr-review') {
    return (
      <div className="px-5 pt-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold">Testo rilevato</h2>
          <button onClick={handleCancel} className="text-sm font-medium px-3 py-1.5" style={{ color: 'var(--color-danger)' }}>Annulla</button>
        </div>
        <p className="text-xs mb-3" style={{ color: 'var(--color-text-secondary)' }}>
          Ecco il testo estratto dalla copertina. Controlla e poi passa alla compilazione del form.
        </p>
        <div className="rounded-xl p-4 mb-4 text-sm leading-relaxed whitespace-pre-wrap" style={{ backgroundColor: 'var(--color-surface)', border: '1px solid var(--color-border)', color: 'var(--color-text)', maxHeight: '300px', overflowY: 'auto' }}>
          {ocrText}
        </div>
        <button
          onClick={handleOcrConfirm}
          className="w-full py-3.5 rounded-xl text-sm font-semibold active:scale-[0.98] transition-transform"
          style={{ backgroundColor: 'var(--color-accent)', color: '#fff' }}
        >
          Compila il form con questi dati →
        </button>
      </div>
    );
  }

  // ===== FORM MODE =====
  return (
    <div className="px-5 pt-5 pb-6">
      <div className="flex items-center justify-between mb-5">
        <h2 className="text-lg font-bold">Dettagli libro</h2>
        <button onClick={handleCancel} className="text-sm font-medium px-3 py-1.5" style={{ color: 'var(--color-text-secondary)' }}>Annulla</button>
      </div>

      {/* Cover preview */}
      {formData.coverUrl && (
        <div className="flex justify-center mb-5">
          <img src={formData.coverUrl} alt="Copertina" className="h-36 rounded-lg shadow-md" onError={(e) => { e.target.style.display = 'none'; }} />
        </div>
      )}

      {/* Live Chicago citation preview */}
      {chicagoPreview && (
        <div className="mb-5 p-3.5 rounded-xl" style={{ backgroundColor: '#fdf6e3', border: '1px solid #e8d5a3' }}>
          <p className="text-[10px] font-semibold uppercase tracking-wider mb-1.5" style={{ color: 'var(--color-accent)' }}>
            Anteprima citazione Chicago 17ª ed.
          </p>
          <p className="text-sm leading-relaxed italic" style={{ color: 'var(--color-text)' }}>
            {chicagoPreview}
          </p>
        </div>
      )}

      <div className="flex flex-col gap-4">
        {/* Title */}
        <FormField label="Titolo *">
          <input type="text" value={formData.title} onChange={(e) => updateField('title', e.target.value)} placeholder="Titolo del libro" autoFocus />
        </FormField>

        {/* Authors */}
        <div>
          <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--color-text-secondary)' }}>Autore/i</label>
          {formData.authors.map((author, i) => (
            <div key={i} className="flex gap-2 mb-2">
              <AutocompleteInput value={author} onChange={(v) => updateAuthor(i, v)} suggestions={authorSuggestions} placeholder="Nome Cognome" />
              {formData.authors.length > 1 && (
                <button onClick={() => removeAuthor(i)} className="w-10 flex items-center justify-center rounded-xl text-xs"
                  style={{ color: 'var(--color-danger)', backgroundColor: 'var(--color-surface)', border: '1px solid var(--color-border)' }}>✕</button>
              )}
            </div>
          ))}
          <button onClick={addAuthor} className="text-xs font-medium mt-1" style={{ color: 'var(--color-accent)' }}>+ Aggiungi autore</button>
        </div>

        {/* Publisher */}
        <FormField label="Editore">
          <AutocompleteInput value={formData.publisher} onChange={(v) => updateField('publisher', v)} suggestions={publisherSuggestions} placeholder="Casa editrice" />
        </FormField>

        {/* Year + ISBN */}
        <div className="grid grid-cols-2 gap-3">
          <FormField label="Anno">
            <input type="text" inputMode="numeric" value={formData.year} onChange={(e) => updateField('year', e.target.value.replace(/\D/g, '').slice(0, 4))} placeholder="Es. 2003" />
          </FormField>
          <FormField label="ISBN">
            <input type="text" value={formData.isbn} onChange={(e) => updateField('isbn', e.target.value)} placeholder="ISBN" />
          </FormField>
        </div>

        {/* Place (for Chicago citation) */}
        <FormField label="Luogo di pubblicazione">
          <input type="text" value={formData.place} onChange={(e) => updateField('place', e.target.value)} placeholder="Es. Milano, Roma" />
        </FormField>

        {/* Room + Shelf */}
        <div className="grid grid-cols-2 gap-3">
          <FormField label="Stanza">
            <AutocompleteInput value={formData.room} onChange={(v) => updateField('room', v)} suggestions={roomSuggestions} placeholder="Es. Studio" />
          </FormField>
          <FormField label="Scaffale">
            <AutocompleteInput value={formData.shelf} onChange={(v) => updateField('shelf', v)} suggestions={shelfSuggestions} placeholder="Es. A3" />
          </FormField>
        </div>

        {/* Notes */}
        <FormField label="Note">
          <textarea value={formData.notes} onChange={(e) => updateField('notes', e.target.value)} placeholder="Note opzionali..." rows={2} style={{ resize: 'none' }} />
        </FormField>

        {/* Submit */}
        <button onClick={handleSubmit}
          className="w-full py-3.5 rounded-xl text-sm font-semibold mt-2 active:scale-[0.98] transition-transform"
          style={{ backgroundColor: 'var(--color-accent)', color: '#fff' }}>
          Salva libro
        </button>
      </div>
    </div>
  );
}

// ---- Helper components ----

function FormField({ label, children }) {
  return (
    <div>
      <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--color-text-secondary)' }}>{label}</label>
      <div className="form-input-wrapper">
        <style jsx>{`
          div :global(input),
          div :global(textarea),
          div :global(select) {
            width: 100%;
            padding: 10px 14px;
            border-radius: 12px;
            font-size: 0.9rem;
            background-color: var(--color-surface);
            border: 1px solid var(--color-border);
            color: var(--color-text);
            outline: none;
          }
          div :global(input:focus),
          div :global(textarea:focus) {
            border-color: var(--color-accent);
          }
        `}</style>
        {children}
      </div>
    </div>
  );
}

function AutocompleteInput({ value, onChange, suggestions, placeholder }) {
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [filtered, setFiltered] = useState([]);
  const wrapperRef = useRef(null);

  const handleChange = (e) => {
    const val = e.target.value;
    onChange(val);
    if (val.length >= 1 && suggestions.length > 0) {
      const f = suggestions.filter(s => s.toLowerCase().includes(val.toLowerCase()) && s.toLowerCase() !== val.toLowerCase()).slice(0, 5);
      setFiltered(f);
      setShowSuggestions(f.length > 0);
    } else { setShowSuggestions(false); }
  };

  const handleSelect = (s) => { onChange(s); setShowSuggestions(false); };

  useEffect(() => {
    const handler = (e) => { if (wrapperRef.current && !wrapperRef.current.contains(e.target)) setShowSuggestions(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  return (
    <div ref={wrapperRef} className="relative flex-1">
      <input type="text" value={value} onChange={handleChange} onFocus={() => { if (value && filtered.length > 0) setShowSuggestions(true); }} placeholder={placeholder} />
      {showSuggestions && (
        <div className="autocomplete-list">
          {filtered.map((s, i) => (<button key={i} onClick={() => handleSelect(s)}>{s}</button>))}
        </div>
      )}
    </div>
  );
}
