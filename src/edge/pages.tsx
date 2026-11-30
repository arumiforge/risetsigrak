import type { ReactNode } from "react";
import { renderToReadableStream } from "react-dom/server";
import { HugeiconsIcon } from "@hugeicons/react";
import { BookOpen01Icon } from "@hugeicons/core-free-icons";
import { loginAction } from "./auth";

function Layout({ title, children, login = false }: { title: string; children: ReactNode; login?: boolean }) {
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
        <main className={login ? "edge-card edge-login-card" : "edge-card"} data-slot="card">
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
    <Layout title="Masuk ke panduan" login>
      {siteKey ? (
        <>
          <p className="edge-description">Gunakan surel dan kode akses yang diberikan oleh pengelola panduan.</p>
          {error && <p role="alert" className="edge-error">{error}</p>}
          <form id="login-form" action="/login" method="post" className="edge-form">
            <input type="hidden" name="next" value={next} />
            <div className="edge-field">
              <label htmlFor="email">Surel</label>
              <input id="email" name="email" type="email" autoComplete="username" autoCapitalize="none" maxLength={254} defaultValue={email} required />
            </div>
            <div className="edge-field">
              <label htmlFor="code">Kode akses</label>
              <input id="code" name="code" type="password" autoComplete="current-password" minLength={64} maxLength={64} required />
            </div>
            <div className="edge-verification" role="group" aria-labelledby="login-verification-label">
              <p id="login-verification-label" className="edge-verification-label">Pemeriksaan keamanan</p>
              <div id="login-widget" className="edge-verification-widget" data-sitekey={siteKey} data-action={loginAction} hidden />
              <p id="login-status" className="edge-verification-status" role="status" tabIndex={-1} />
              <button className="edge-button edge-retry" type="button" id="login-retry" hidden>Coba lagi</button>
              <noscript><p className="edge-verification-status">Aktifkan JavaScript untuk menyelesaikan pemeriksaan keamanan.</p></noscript>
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
