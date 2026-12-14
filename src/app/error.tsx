"use client";

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="app-frame">
      <div className="screen">
        <h1>Something curdled.</h1>
        <p className="muted">The list should still be there. Try that again.</p>
        <button className="button primary" type="button" onClick={reset}>
          Try again
        </button>
      </div>
    </main>
  );
}
