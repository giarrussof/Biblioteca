'use client';

import { useRef } from 'react';

export default function SettingsView({ stats, onExport, onImport }) {
  const fileInputRef = useRef(null);

  const handleImportClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      await onImport(text);
    } catch (err) {
      console.error('Import error:', err);
    }
    e.target.value = '';
  };

  return (
    <div className="px-5 pt-6 pb-24">
      <h2 className="text-lg font-bold mb-6">Impostazioni</h2>

      {/* Stats */}
      {stats && (
        <div className="rounded-2xl p-5 mb-6"
          style={{ backgroundColor: 'var(--color-surface)', border: '1px solid var(--color-border)' }}>
          <h3 className="text-xs font-semibold uppercase tracking-wider mb-4" style={{ color: 'var(--color-text-secondary)' }}>
            Statistiche
          </h3>
          <div className="grid grid-cols-2 gap-4">
            <StatBox label="Volumi" value={stats.totalBooks} />
            <StatBox label="Autori" value={stats.totalAuthors} />
            <StatBox label="Stanze" value={stats.totalRooms} />
            <StatBox label="Con ISBN" value={stats.withIsbn} />
          </div>
        </div>
      )}

      {/* Info */}
      <div className="rounded-2xl p-5 mb-6"
        style={{ backgroundColor: 'var(--color-surface)', border: '1px solid var(--color-border)' }}>
        <h3 className="text-xs font-semibold uppercase tracking-wider mb-2" style={{ color: 'var(--color-text-secondary)' }}>
          Fonti dati
        </h3>
        <p className="text-xs leading-relaxed" style={{ color: 'var(--color-text-secondary)' }}>
          I dati bibliografici vengono cercati su Google Books, OPAC SBN (catalogo nazionale italiano) e OpenLibrary. 
          La citazione Chicago 17ª ed. viene generata automaticamente dai dati inseriti. 
          L'OCR della copertina utilizza Tesseract.js (elaborazione locale, nessun dato inviato a server esterni).
        </p>
      </div>

      {/* Export / Import */}
      <div className="flex flex-col gap-3">
        <button onClick={onExport}
          className="w-full py-3.5 rounded-xl text-sm font-medium flex items-center justify-center gap-2"
          style={{ backgroundColor: 'var(--color-surface)', border: '1px solid var(--color-border)', color: 'var(--color-text)' }}>
          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" />
          </svg>
          Esporta JSON
        </button>

        <button onClick={handleImportClick}
          className="w-full py-3.5 rounded-xl text-sm font-medium flex items-center justify-center gap-2"
          style={{ backgroundColor: 'var(--color-surface)', border: '1px solid var(--color-border)', color: 'var(--color-text)' }}>
          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="17 8 12 3 7 8" /><line x1="12" y1="3" x2="12" y2="15" />
          </svg>
          Importa JSON
        </button>
        <input ref={fileInputRef} type="file" accept=".json" onChange={handleFileChange} className="hidden" />

        <p className="text-xs mt-2 text-center" style={{ color: 'var(--color-text-secondary)' }}>
          Tutti i dati sono salvati localmente sul dispositivo.
          <br />Nessun account richiesto. Nessun dato inviato a server.
        </p>
      </div>
    </div>
  );
}

function StatBox({ label, value }) {
  return (
    <div className="text-center">
      <p className="text-2xl font-bold" style={{ fontFamily: 'Libre Baskerville, serif', color: 'var(--color-accent)' }}>{value}</p>
      <p className="text-xs mt-0.5" style={{ color: 'var(--color-text-secondary)' }}>{label}</p>
    </div>
  );
}
