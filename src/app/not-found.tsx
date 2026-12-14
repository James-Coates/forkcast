import Link from "next/link";

export default function NotFound() {
  return (
    <main className="app-frame">
      <div className="screen">
        <h1>That page left the kitchen.</h1>
        <Link className="button primary" href="/">
          Back home
        </Link>
      </div>
    </main>
  );
}
