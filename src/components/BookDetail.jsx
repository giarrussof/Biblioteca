'use client';

import { useState } from 'react';
import { getRoomSuggestions, getShelfSuggestions } from '@/lib/db';

export default function BookDetail({ book, onClose, onUpdate, onDelete }) {
  const [editing, setEditing] = useState(false);
  const [formData, setFormData] = useState({
    title: book.title || '',
    authors: book.authors && book.authors.length > 0 ? [...book.authors] : [''],
    publisher: book.publisher || '',
    year: book.year ? String(book.year) : '',
    isbn: book.isbn || '',
    room: book.room || '',
    shelf: book.shelf || '',
    coverUrl: book.coverUrl || '',
    notes: book.notes || '',
  });
  const [confirmDelete, setConfirmDelete] = useState(false);

  const updateField = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleSave = () => {
    if (!formData.title.trim()) return;
    onUpdate(book.id, {
      title: formData.title.trim(),
      authors: formData.authors.map(a => a.trim()).filter(Boolean),
      publisher: formData.publisher.trim(),
      year: formData.year ? parseInt(formData.year) : null,
      isbn: formData.isbn.trim() || null,
      room: formData.room.trim(),
      shelf: formData.shelf.trim(),
      coverUrl: formData.coverUrl || null,
      notes: formData.notes.trim(),
    });
  };

  const handleDelete = () => {
    if (confirmDelete) {
      onDelete(book.id);
    } else {
      setConfirmDelete(true);
      setTimeout(() => setConfirmDelete(false), 3000);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[200] flex flex-col"
      style={{ backgroundColor: 'var(--color-bg)' }}
    >
      {/* Top bar */}
      <div
        className="flex items-center justify-between px-4 py-3"
        style={{ backgroundColor: 'var(--color-nav)', color: 'var(--color-nav-text)' }}
      >
        <button onClick={onClose} className="text-sm font-medium py-1 px-2">
          ← Indietro
        </button>
        {!editing ? (
          <button
            onClick={() => setEditing(true)}
            className="text-sm font-medium py-1 px-3 rounded-lg"
            style={{ color: 'var(--color-accent)' }}
          >
            Modifica
          </button>
        ) : (
          <button
            onClick={handleSave}
            className="text-sm font-semibold py-1 px-3 rounded-lg"
            style={{ color: 'var(--color-accent)' }}
          >
            Salva
          </button>
        )}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto px-5 pt-5 pb-24">
        {!editing ? (
          /* View mode */
          <div>
            {book.coverUrl && (
              <div className="flex justify-center mb-5">
                <img
                  src={book.coverUrl}
                  alt="Copertina"
                  className="h-44 rounded-lg shadow-md"
                  onError={(e) => { e.target.style.display = 'none'; }}
                />
              </div>
            )}
            <h2 className="text-xl font-bold leading-tight mb-1">{book.title}</h2>
            {book.authors && book.authors.length > 0 && (
              <p className="text-sm mb-3" style={{ color: 'var(--color-text-secondary)' }}>
                {book.authors.join(', ')}
              </p>
            )}

            <div className="flex flex-col gap-3 mt-5">
              {book.publisher && <InfoRow label="Editore" value={book.publisher} />}
              {book.year && <InfoRow label="Anno" value={String(book.year)} />}
              {book.isbn && <InfoRow label="ISBN" value={book.isbn} />}
              {book.room && <InfoRow label="Stanza" value={book.room} />}
              {book.shelf && <InfoRow label="Scaffale" value={book.shelf} />}
              {book.notes && <InfoRow label="Note" value={book.notes} />}
            </div>

            {/* Chicago citation */}
            {book.chicago && (
              <div className="mt-5 p-3.5 rounded-xl" style={{ backgroundColor: '#fdf6e3', border: '1px solid #e8d5a3' }}>
                <p className="text-[10px] font-semibold uppercase tracking-wider mb-1.5" style={{ color: 'var(--color-accent)' }}>
                  Citazione Chicago 17ª ed.
                </p>
                <p className="text-sm leading-relaxed italic" style={{ color: 'var(--color-text)' }}>
                  {book.chicago}
                </p>
                <button
                  onClick={() => {
                    navigator.clipboard?.writeText(book.chicago);
                  }}
                  className="mt-2 text-xs font-medium"
                  style={{ color: 'var(--color-accent)' }}
                >
                  📋 Copia citazione
                </button>
              </div>
            )}

            {book.createdAt && (
              <p className="text-xs mt-6" style={{ color: 'var(--color-text-secondary)' }}>
                Aggiunto il {new Date(book.createdAt).toLocaleDateString('it-IT')}
              </p>
            )}
          </div>
        ) : (
          /* Edit mode */
          <div className="flex flex-col gap-4">
            <EditField label="Titolo *" value={formData.title} onChange={(v) => updateField('title', v)} />
            
            <div>
              <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--color-text-secondary)' }}>Autore/i</label>
              {formData.authors.map((a, i) => (
                <div key={i} className="flex gap-2 mb-2">
                  <input
                    type="text"
                    value={a}
                    onChange={(e) => {
                      const authors = [...formData.authors];
                      authors[i] = e.target.value;
                      setFormData(prev => ({ ...prev, authors }));
                    }}
                    className="flex-1 px-3 py-2.5 rounded-xl text-sm"
                    style={{ backgroundColor: 'var(--color-surface)', border: '1px solid var(--color-border)', color: 'var(--color-text)' }}
                  />
                  {formData.authors.length > 1 && (
                    <button
                      onClick={() => {
                        setFormData(prev => ({
                          ...prev,
                          authors: prev.authors.filter((_, idx) => idx !== i),
                        }));
                      }}
                      className="w-10 flex items-center justify-center rounded-xl text-xs"
                      style={{ color: 'var(--color-danger)' }}
                    >
                      ✕
                    </button>
                  )}
                </div>
              ))}
              <button
                onClick={() => setFormData(prev => ({ ...prev, authors: [...prev.authors, ''] }))}
                className="text-xs font-medium"
                style={{ color: 'var(--color-accent)' }}
              >
                + Aggiungi autore
              </button>
            </div>

            <EditField label="Editore" value={formData.publisher} onChange={(v) => updateField('publisher', v)} />
            
            <div className="grid grid-cols-2 gap-3">
              <EditField label="Anno" value={formData.year} onChange={(v) => updateField('year', v.replace(/\D/g, '').slice(0, 4))} inputMode="numeric" />
              <EditField label="ISBN" value={formData.isbn} onChange={(v) => updateField('isbn', v)} />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <EditField label="Stanza" value={formData.room} onChange={(v) => updateField('room', v)} />
              <EditField label="Scaffale" value={formData.shelf} onChange={(v) => updateField('shelf', v)} />
            </div>

            <div>
              <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--color-text-secondary)' }}>Note</label>
              <textarea
                value={formData.notes}
                onChange={(e) => updateField('notes', e.target.value)}
                rows={3}
                className="w-full px-3 py-2.5 rounded-xl text-sm"
                style={{ backgroundColor: 'var(--color-surface)', border: '1px solid var(--color-border)', color: 'var(--color-text)', resize: 'none' }}
              />
            </div>
          </div>
        )}

        {/* Delete button */}
        <button
          onClick={handleDelete}
          className="w-full mt-8 py-3 rounded-xl text-sm font-medium"
          style={{
            backgroundColor: confirmDelete ? 'var(--color-danger)' : 'transparent',
            color: confirmDelete ? '#fff' : 'var(--color-danger)',
            border: confirmDelete ? 'none' : '1px solid var(--color-danger)',
          }}
        >
          {confirmDelete ? 'Conferma eliminazione' : 'Elimina libro'}
        </button>
      </div>
    </div>
  );
}

function InfoRow({ label, value }) {
  return (
    <div
      className="flex items-start gap-3 py-2.5 border-b"
      style={{ borderColor: 'var(--color-border)' }}
    >
      <span className="text-xs font-medium w-20 flex-shrink-0 pt-0.5" style={{ color: 'var(--color-text-secondary)' }}>
        {label}
      </span>
      <span className="text-sm flex-1">{value}</span>
    </div>
  );
}

function EditField({ label, value, onChange, inputMode }) {
  return (
    <div>
      <label className="block text-xs font-medium mb-1.5" style={{ color: 'var(--color-text-secondary)' }}>{label}</label>
      <input
        type="text"
        inputMode={inputMode}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full px-3 py-2.5 rounded-xl text-sm"
        style={{ backgroundColor: 'var(--color-surface)', border: '1px solid var(--color-border)', color: 'var(--color-text)' }}
      />
    </div>
  );
}
