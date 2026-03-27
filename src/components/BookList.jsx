'use client';

import { useState } from 'react';

export default function BookList({
  books,
  rooms,
  searchQuery,
  filterRoom,
  onSearchChange,
  onFilterRoom,
  onSelectBook,
  loading,
}) {
  return (
    <div className="px-4 pt-4">
      {/* Search */}
      <div className="relative mb-3">
        <svg
          className="absolute left-3 top-1/2 -translate-y-1/2 w-4.5 h-4.5 opacity-40"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        >
          <circle cx="11" cy="11" r="8" />
          <path d="m21 21-4.35-4.35" />
        </svg>
        <input
          type="text"
          placeholder="Cerca per titolo, autore, ISBN..."
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          className="w-full pl-10 pr-4 py-3 rounded-xl text-sm"
          style={{
            backgroundColor: 'var(--color-surface)',
            border: '1px solid var(--color-border)',
            color: 'var(--color-text)',
          }}
        />
        {searchQuery && (
          <button
            onClick={() => onSearchChange('')}
            className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full flex items-center justify-center text-xs"
            style={{ backgroundColor: 'var(--color-border)', color: 'var(--color-text-secondary)' }}
          >
            ✕
          </button>
        )}
      </div>

      {/* Room filters */}
      {rooms.length > 0 && (
        <div className="flex gap-2 mb-4 overflow-x-auto pb-1 -mx-1 px-1">
          <FilterChip
            label="Tutti"
            active={!filterRoom}
            onClick={() => onFilterRoom('')}
          />
          {rooms.map((room) => (
            <FilterChip
              key={room}
              label={room}
              active={filterRoom === room}
              onClick={() => onFilterRoom(filterRoom === room ? '' : room)}
            />
          ))}
        </div>
      )}

      {/* Book list */}
      {loading ? (
        <div className="flex items-center justify-center py-20 opacity-40">
          <p className="text-sm">Caricamento...</p>
        </div>
      ) : books.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 opacity-50">
          <svg className="w-16 h-16 mb-4 opacity-30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1">
            <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
          </svg>
          <p className="text-sm font-medium mb-1">
            {searchQuery ? 'Nessun risultato' : 'La biblioteca è vuota'}
          </p>
          <p className="text-xs">
            {searchQuery ? 'Prova con altri termini' : 'Inizia aggiungendo il primo libro'}
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-2.5">
          <p className="text-xs px-1 mb-1" style={{ color: 'var(--color-text-secondary)' }}>
            {books.length} {books.length === 1 ? 'volume' : 'volumi'}
            {filterRoom ? ` in "${filterRoom}"` : ''}
            {searchQuery ? ` per "${searchQuery}"` : ''}
          </p>
          {books.map((book) => (
            <BookCard key={book.id} book={book} onClick={() => onSelectBook(book)} />
          ))}
        </div>
      )}
    </div>
  );
}

function BookCard({ book, onClick }) {
  return (
    <button
      onClick={onClick}
      className="w-full text-left rounded-xl p-3.5 flex gap-3.5 transition-transform active:scale-[0.98]"
      style={{
        backgroundColor: 'var(--color-surface)',
        border: '1px solid var(--color-border)',
      }}
    >
      {/* Cover or placeholder */}
      <div
        className="w-12 h-16 rounded-md flex-shrink-0 flex items-center justify-center overflow-hidden"
        style={{
          backgroundColor: book.coverUrl ? 'transparent' : 'var(--color-bg)',
          border: book.coverUrl ? 'none' : '1px solid var(--color-border)',
        }}
      >
        {book.coverUrl ? (
          <img
            src={book.coverUrl}
            alt=""
            className="w-full h-full object-cover rounded-md"
            onError={(e) => {
              e.target.style.display = 'none';
              e.target.parentElement.innerHTML = '<span style="font-size:18px;opacity:0.3">📖</span>';
            }}
          />
        ) : (
          <span className="text-lg opacity-30">📖</span>
        )}
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0">
        <h3
          className="text-sm font-semibold leading-tight truncate"
          style={{ color: 'var(--color-text)' }}
        >
          {book.title}
        </h3>
        {book.authors && book.authors.length > 0 && (
          <p
            className="text-xs mt-0.5 truncate"
            style={{ color: 'var(--color-text-secondary)' }}
          >
            {book.authors.join(', ')}
          </p>
        )}
        <div className="flex items-center gap-2 mt-1.5 flex-wrap">
          {book.year && (
            <span
              className="text-[10px] px-1.5 py-0.5 rounded"
              style={{ backgroundColor: 'var(--color-bg)', color: 'var(--color-text-secondary)' }}
            >
              {book.year}
            </span>
          )}
          {book.room && (
            <span
              className="text-[10px] px-1.5 py-0.5 rounded"
              style={{ backgroundColor: 'var(--color-bg)', color: 'var(--color-text-secondary)' }}
            >
              📍 {book.room}{book.shelf ? ` · ${book.shelf}` : ''}
            </span>
          )}
        </div>
      </div>

      {/* Arrow */}
      <svg
        className="w-4 h-4 flex-shrink-0 self-center opacity-25"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      >
        <path d="m9 18 6-6-6-6" />
      </svg>
    </button>
  );
}

function FilterChip({ label, active, onClick }) {
  return (
    <button
      onClick={onClick}
      className="px-3.5 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors flex-shrink-0"
      style={{
        backgroundColor: active ? 'var(--color-nav)' : 'var(--color-surface)',
        color: active ? 'var(--color-nav-text)' : 'var(--color-text-secondary)',
        border: `1px solid ${active ? 'var(--color-nav)' : 'var(--color-border)'}`,
      }}
    >
      {label}
    </button>
  );
}
