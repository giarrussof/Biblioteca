'use client';

import { useState, useEffect, useCallback } from 'react';
import { getAllBooks, searchBooks, addBook, deleteBook, updateBook, getStats, getAllRooms, exportAllBooks, importBooks } from '@/lib/db';
import BookList from '@/components/BookList';
import AddBookView from '@/components/AddBookView';
import BookDetail from '@/components/BookDetail';
import SettingsView from '@/components/SettingsView';
import Toast from '@/components/Toast';

const TABS = {
  LIBRARY: 'library',
  ADD: 'add',
  SETTINGS: 'settings',
};

export default function Home() {
  const [activeTab, setActiveTab] = useState(TABS.LIBRARY);
  const [books, setBooks] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [stats, setStats] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterRoom, setFilterRoom] = useState('');
  const [selectedBook, setSelectedBook] = useState(null);
  const [toast, setToast] = useState(null);
  const [loading, setLoading] = useState(true);

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 2500);
  }, []);

  const refreshData = useCallback(async () => {
    try {
      const [allBooks, allRooms, allStats] = await Promise.all([
        searchQuery ? searchBooks(searchQuery) : getAllBooks(),
        getAllRooms(),
        getStats(),
      ]);
      
      const filtered = filterRoom
        ? allBooks.filter(b => b.room === filterRoom)
        : allBooks;
      
      setBooks(filtered);
      setRooms(allRooms);
      setStats(allStats);
    } catch (e) {
      console.error('Error loading data:', e);
    } finally {
      setLoading(false);
    }
  }, [searchQuery, filterRoom]);

  useEffect(() => {
    refreshData();
  }, [refreshData]);

  const handleAddBook = async (book) => {
    try {
      await addBook(book);
      showToast('Libro aggiunto');
      setActiveTab(TABS.LIBRARY);
      refreshData();
    } catch (e) {
      showToast('Errore nel salvataggio', 'error');
    }
  };

  const handleUpdateBook = async (id, changes) => {
    try {
      await updateBook(id, changes);
      showToast('Libro aggiornato');
      setSelectedBook(null);
      refreshData();
    } catch (e) {
      showToast('Errore nell\'aggiornamento', 'error');
    }
  };

  const handleDeleteBook = async (id) => {
    try {
      await deleteBook(id);
      showToast('Libro eliminato');
      setSelectedBook(null);
      refreshData();
    } catch (e) {
      showToast('Errore nell\'eliminazione', 'error');
    }
  };

  const handleExport = async () => {
    try {
      const json = await exportAllBooks();
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `biblioteca_${new Date().toISOString().split('T')[0]}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Export completato');
    } catch (e) {
      showToast('Errore nell\'export', 'error');
    }
  };

  const handleImport = async (jsonString) => {
    try {
      const count = await importBooks(jsonString);
      showToast(`${count} libri importati`);
      refreshData();
    } catch (e) {
      showToast('Errore nell\'importazione: formato non valido', 'error');
    }
  };

  return (
    <div className="flex flex-col min-h-[100dvh]">
      {/* Header */}
      <header
        className="px-5 pt-4 pb-3 flex items-center justify-between"
        style={{ backgroundColor: 'var(--color-nav)', color: 'var(--color-nav-text)' }}
      >
        <div>
          <h1 className="text-xl tracking-tight">Biblioteca</h1>
          {stats && (
            <p className="text-xs mt-0.5 opacity-60">
              {stats.totalBooks} {stats.totalBooks === 1 ? 'volume' : 'volumi'}
            </p>
          )}
        </div>
        <div
          className="w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold"
          style={{ backgroundColor: 'var(--color-accent)' }}
        >
          B
        </div>
      </header>

      {/* Content area */}
      <main className="flex-1 overflow-y-auto pb-20">
        {activeTab === TABS.LIBRARY && (
          <BookList
            books={books}
            rooms={rooms}
            searchQuery={searchQuery}
            filterRoom={filterRoom}
            onSearchChange={setSearchQuery}
            onFilterRoom={setFilterRoom}
            onSelectBook={setSelectedBook}
            loading={loading}
          />
        )}
        {activeTab === TABS.ADD && (
          <AddBookView onSave={handleAddBook} showToast={showToast} />
        )}
        {activeTab === TABS.SETTINGS && (
          <SettingsView
            stats={stats}
            onExport={handleExport}
            onImport={handleImport}
          />
        )}
      </main>

      {/* Bottom Tab Bar */}
      <nav
        className="fixed bottom-0 left-0 right-0 flex items-stretch safe-bottom"
        style={{
          backgroundColor: 'var(--color-nav)',
          borderTop: '1px solid rgba(255,255,255,0.08)',
          zIndex: 100,
        }}
      >
        <TabButton
          active={activeTab === TABS.LIBRARY}
          onClick={() => setActiveTab(TABS.LIBRARY)}
          icon={<LibraryIcon />}
          label="Biblioteca"
        />
        <TabButton
          active={activeTab === TABS.ADD}
          onClick={() => setActiveTab(TABS.ADD)}
          icon={<AddIcon />}
          label="Aggiungi"
          accent
        />
        <TabButton
          active={activeTab === TABS.SETTINGS}
          onClick={() => setActiveTab(TABS.SETTINGS)}
          icon={<SettingsIcon />}
          label="Altro"
        />
      </nav>

      {/* Book Detail Modal */}
      {selectedBook && (
        <BookDetail
          book={selectedBook}
          onClose={() => setSelectedBook(null)}
          onUpdate={handleUpdateBook}
          onDelete={handleDeleteBook}
        />
      )}

      {/* Toast */}
      {toast && <Toast message={toast.message} type={toast.type} />}
    </div>
  );
}

function TabButton({ active, onClick, icon, label, accent }) {
  return (
    <button
      onClick={onClick}
      className="flex-1 flex flex-col items-center justify-center py-2.5 gap-0.5 transition-colors"
      style={{
        color: active
          ? (accent ? 'var(--color-accent)' : '#ffffff')
          : 'rgba(255,255,255,0.4)',
        background: 'none',
        border: 'none',
      }}
    >
      <span className="w-6 h-6">{icon}</span>
      <span className="text-[10px] font-medium tracking-wide">{label}</span>
    </button>
  );
}

function LibraryIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
    </svg>
  );
}

function AddIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

function SettingsIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
      <circle cx="12" cy="12" r="1" /><circle cx="12" cy="5" r="1" /><circle cx="12" cy="19" r="1" />
    </svg>
  );
}
