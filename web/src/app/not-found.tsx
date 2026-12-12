import Link from "next/link";

export default function NotFound() {
  return (
    <div className="py-20 text-center">
      <p className="font-mono text-sm text-muted">404</p>
      <h1 className="mt-2 text-xl font-semibold">Pagina nu există</h1>
      <Link href="/" className="mt-6 inline-block text-sm text-muted hover:text-text">
        ← Înapoi la hartă
      </Link>
    </div>
  );
}
