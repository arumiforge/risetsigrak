import type { ReactNode } from "react";
import { renderToReadableStream } from "react-dom/server";
import { HugeiconsIcon } from "@hugeicons/react";
import { BookOpen01Icon } from "@hugeicons/core-free-icons";
import { loginAction } from "./auth";

function Layout({ title, children, page }: { title: string; children: ReactNode; page: "login" | "account" }) {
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
        <main className={page === "login" ? "edge-card edge-login-card" : "edge-card edge-account-page"} data-slot="card">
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
  siteKey: string | null, next: string, status = 200, { error, username }: { error?: string; username?: string } = {},
) {
  const needsChallenge = siteKey !== null;
  const loginAvailable = needsChallenge || status !== 503;
  const stream = await renderToReadableStream(
    <Layout title="Masuk ke panduan" page="login">
      {loginAvailable && <p className="edge-description">Gunakan surel undangan jika belum mengganti nama pengguna.</p>}
      {error && <p role="alert" className="edge-error">{error}</p>}
      {loginAvailable ? (
        <>
          <form id="login-form" action="/login" method="post" className="edge-form">
            <input type="hidden" name="next" value={next} />
            <div className="edge-field">
              <label htmlFor="username">Nama pengguna atau surel</label>
              <input id="username" name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} maxLength={254} defaultValue={username} required />
            </div>
            <div className="edge-field">
              <label htmlFor="password">Kata sandi atau kode akses</label>
              <input id="password" name="password" type="password" autoComplete="current-password" maxLength={256} required />
            </div>
            {needsChallenge && (
              <div className="edge-verification" role="group" aria-labelledby="login-verification-label">
                <p id="login-verification-label" className="edge-verification-label">Pemeriksaan keamanan</p>
                <div id="login-widget" className="edge-verification-widget" data-sitekey={siteKey} data-action={loginAction} hidden />
                <p id="login-status" className="edge-verification-status" role="status" tabIndex={-1} />
                <button className="edge-button edge-retry" type="button" id="login-retry" hidden>Coba lagi</button>
                <noscript><p className="edge-verification-status">Aktifkan JavaScript untuk menyelesaikan pemeriksaan keamanan.</p></noscript>
              </div>
            )}
            <button className="edge-button edge-primary" type="submit" aria-describedby={needsChallenge ? "login-status" : undefined} data-slot="button" disabled={needsChallenge}>Masuk</button>
          </form>
          {needsChallenge && <script src="/assets/scripts/login.js" defer />}
        </>
      ) : <p className="edge-description">Login belum tersedia. Hubungi pengelola panduan.</p>}
    </Layout>,
  );
  return html(stream, status);
}

type AccountSettings = {
  username: string;
  admin: boolean;
  loginRequired: boolean;
  turnstileEnabled: boolean;
  turnstileConfigured: boolean;
};

export async function accountPage(
  { username, admin, loginRequired, turnstileEnabled, turnstileConfigured }: AccountSettings,
  { notice, error }: { notice?: string; error?: string } = {},
  status = 200,
) {
  const stream = await renderToReadableStream(
    <Layout title="Akun" page="account">
      <p className="edge-description">{username}</p>
      <div className="edge-account-actions">
        <a className="edge-button" href="/unduh/panduan.zip">Unduh panduan luring</a>
        <a className="edge-button" href="/">Kembali ke panduan</a>
        <form action="/logout" method="post">
          <button className="edge-button" type="submit">Keluar</button>
        </form>
      </div>
      {notice && <p role="status" className="edge-notice">{notice}</p>}
      {error && <p role="alert" className="edge-error">{error}</p>}
      <section className="edge-account-section" aria-labelledby="credentials-title">
        <h2 id="credentials-title">Nama pengguna dan kata sandi</h2>
        <form className="edge-form" action="/akun/kredensial" method="post">
          <label htmlFor="account-username">Nama pengguna</label>
          <input id="account-username" name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} minLength={3} maxLength={254} defaultValue={username} aria-describedby="account-username-help" required />
          <p className="edge-field-help" id="account-username-help">Gunakan huruf Latin, angka, titik, tanda hubung, atau garis bawah. Anda juga dapat memakai surel undangan Anda.</p>
          <label htmlFor="current-password">Kata sandi atau kode akses saat ini</label>
          <input id="current-password" name="currentPassword" type="password" autoComplete="current-password" maxLength={256} required />
          <label htmlFor="new-password">Kata sandi baru</label>
          <input id="new-password" name="newPassword" type="password" autoComplete="new-password" minLength={15} maxLength={256} aria-describedby="new-password-help" />
          <p className="edge-field-help" id="new-password-help">Gunakan minimal 15 karakter. Kosongkan kedua kolom kata sandi baru jika hanya mengubah nama pengguna.</p>
          <label htmlFor="confirm-password">Ulangi kata sandi baru</label>
          <input id="confirm-password" name="confirmPassword" type="password" autoComplete="new-password" maxLength={256} />
          <button className="edge-button edge-primary" type="submit">Simpan kredensial</button>
        </form>
      </section>
      {admin && (
        <section className="edge-account-section" aria-labelledby="access-title">
          <h2 id="access-title">Akses panduan</h2>
          <form className="edge-form" action="/akun/akses" method="post">
            <label htmlFor="login-required">Login untuk membaca</label>
            <select id="login-required" name="loginRequired" defaultValue={loginRequired ? "1" : "0"} aria-describedby="login-required-help">
              <option value="1">Wajib login</option>
              <option value="0">Terbuka untuk umum</option>
            </select>
            <p className="edge-field-help" id="login-required-help">Akun dan unduhan ZIP selalu memerlukan login.</p>
            <label htmlFor="turnstile-enabled">Turnstile saat login</label>
            <select id="turnstile-enabled" name="turnstileEnabled" defaultValue={turnstileEnabled ? "1" : "0"} aria-describedby={turnstileConfigured ? undefined : "turnstile-help"}>
              <option value="1" disabled={!turnstileConfigured && !turnstileEnabled}>Aktif</option>
              <option value="0">Nonaktif</option>
            </select>
            {!turnstileConfigured && <p className="edge-field-help" id="turnstile-help">Siapkan kunci widget Cloudflare untuk mengaktifkan Turnstile.</p>}
            <button className="edge-button edge-primary" type="submit">Simpan akses</button>
          </form>
        </section>
      )}
    </Layout>,
  );
  return html(stream, status);
}

function html(stream: ReadableStream, status = 200) {
  return new Response(stream, { status, headers: { "Content-Type": "text/html; charset=utf-8" } });
}
