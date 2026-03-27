'use client';

export default function Toast({ message, type = 'success' }) {
  return (
    <div className="toast" style={{
      backgroundColor: type === 'error' ? 'var(--color-danger)' : 'var(--color-nav)',
    }}>
      {message}
    </div>
  );
}
