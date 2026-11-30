import type { ReactNode } from "react";
import { renderToReadableStream } from "react-dom/server";
import { HugeiconsIcon } from "@hugeicons/react";
import { BookOpen01Icon } from "@hugeicons/core-free-icons";
import { loginAction } from "./auth";

function Layout({ title, children }: { title: string; children: ReactNode }) {
  return (
    <html lang="id">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="robots" content="noindex, nofollow" />
        <title>{`${title} · Riset SIGRAK`}</title>
        <link rel="stylesheet" href="/assets/styles/tokens.css" />
        <link rel="stylesheet" href="/assets/styles/base.css" />
        <link rel="stylesheet" href="/assets/styles/edge.css" />
      </head>
      <body className="edge-screen">
        <main className="edge-card" data-slot="card">
          <div className="edge-brand">
            <span className="edge-mark"><HugeiconsIcon icon={BookOpen01Icon} size={20} aria-hidden="true" /></span>
            Riset SIGRAK
          </div>
          <h1>{title}</h1>
          {children}
        </main>
      </body>
    </html>
  );
}

export async function loginPage(
  siteKey: string | null, next: string, status = 200, { error, email }: { error?: string; email?: string } = {},
) {
  const stream = await renderToReadableStream(
    <Layout title="Masuk ke panduan">
      {error && <p role="alert" className="edge-error">{error}</p>}
      {siteKey ? (
        <>
          <p className="edge-description">Gunakan surel dan kode akses yang diberikan oleh pengelola panduan.</p>
          <form id="login-form" action="/login" method="post" className="edge-form">
            <input type="hidden" name="next" value={next} />
            <label htmlFor="email">Surel</label>
            <input id="email" name="email" type="email" autoComplete="username" maxLength={254} defaultValue={email} required />
            <label htmlFor="code">Kode akses</label>
            <input id="code" name="code" type="password" autoComplete="current-password" minLength={64} maxLength={64} required />
            <div className="edge-verification">
              <div id="login-widget" className="edge-verification-widget" data-sitekey={siteKey} data-action={loginAction} hidden />
              <p id="login-status" className="edge-verification-status" role="status" tabIndex={-1} />
              <button className="edge-button" type="button" id="login-retry" hidden>Ulangi pemeriksaan</button>
              <noscript><p>Aktifkan JavaScript untuk menyelesaikan pemeriksaan Turnstile.</p></noscript>
            </div>
            <button className="edge-button edge-primary" type="submit" aria-describedby="login-status" data-slot="button" disabled>Masuk</button>
          </form>
          <script src="/assets/scripts/login.js" defer />
        </>
      ) : <p className="edge-description">Login belum tersedia. Hubungi pengelola panduan.</p>}
    </Layout>,
  );
  return html(stream, status);
}

export async function accountPage(email: string) {
  const stream = await renderToReadableStream(
    <Layout title="Akun">
      <p className="edge-description">{email}</p>
      <div className="edge-account-actions">
        <a className="edge-button" href="/unduh/panduan.zip">Unduh panduan luring</a>
        <a className="edge-button" href="/">Kembali ke panduan</a>
        <form action="/logout" method="post">
          <button className="edge-button edge-primary" type="submit">Keluar</button>
        </form>
      </div>
    </Layout>,
  );
  return html(stream);
}

function html(stream: ReadableStream, status = 200) {
  return new Response(stream, { status, headers: { "Content-Type": "text/html; charset=utf-8" } });
}
