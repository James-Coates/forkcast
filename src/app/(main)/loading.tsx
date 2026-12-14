export default function Loading() {
  return (
    <main className="screen" aria-busy="true" aria-label="Loading">
      <div className="skeleton title" />
      <div className="skeleton line" />
      <div className="skeleton card" />
      <div className="skeleton card" />
    </main>
  );
}
