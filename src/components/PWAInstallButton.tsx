import {useState} from 'react';
import {Check, Copy, Download, ExternalLink, Smartphone} from 'lucide-react';
import {usePWAInstall} from '../hooks/usePWAInstall';

const APP_PUBLIC_URL = 'https://wajikanime-stream.ai.studio';
const PWABUILDER_URL = `https://www.pwabuilder.com/reportcard?site=${encodeURIComponent(APP_PUBLIC_URL)}`;

function buildLauncherHtml(targetUrl: string): string {
  const safeTarget = targetUrl.replace(/"/g, '&quot;');
  const safePwaUrl = `https://www.pwabuilder.com/reportcard?site=${encodeURIComponent(targetUrl)}`;
  return `<!doctype html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>KuraStream — Launcher Aplikasi</title>
  <meta name="theme-color" content="#07070B" />
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      min-height: 100vh;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
      background: radial-gradient(circle at top left, rgba(249,115,22,.22), transparent 45%),
                  radial-gradient(circle at bottom right, rgba(56,189,248,.16), transparent 45%),
                  #07070B;
      color: #F4F4F6;
      font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    }
    .card {
      width: 100%;
      max-width: 420px;
      background: rgba(255,255,255,0.06);
      border: 1px solid rgba(255,255,255,0.18);
      border-radius: 28px;
      padding: 28px 24px;
      text-align: center;
      box-shadow: 0 24px 60px rgba(0,0,0,0.65);
    }
    .logo {
      width: 68px;
      height: 68px;
      margin: 0 auto 14px;
      border-radius: 20px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 32px;
      font-weight: 800;
      color: #fff;
      background: linear-gradient(135deg, #FB923C, #EA580C);
      box-shadow: 0 12px 28px rgba(249,115,22,0.45);
    }
    h1 { font-size: 24px; font-weight: 800; letter-spacing: -0.02em; }
    p { margin-top: 8px; font-size: 13px; line-height: 1.55; color: #D4D4D8; }
    .btn {
      display: block;
      width: 100%;
      margin-top: 14px;
      padding: 13px 18px;
      border-radius: 999px;
      text-decoration: none;
      font-size: 14px;
      font-weight: 700;
    }
    .btn-primary {
      background: linear-gradient(135deg, #FB923C, #EA580C);
      color: #fff;
      box-shadow: 0 10px 24px rgba(249,115,22,0.4);
    }
    .btn-secondary {
      background: rgba(56,189,248,0.16);
      border: 1px solid rgba(56,189,248,0.4);
      color: #BAE6FD;
    }
    .note {
      margin-top: 18px;
      padding-top: 14px;
      border-top: 1px solid rgba(255,255,255,0.1);
      font-size: 12px;
      color: #A1A1AA;
      line-height: 1.55;
      text-align: left;
    }
    .note strong { color: #fff; }
  </style>
</head>
<body>
  <main class="card">
    <div class="logo">K</div>
    <h1>KuraStream</h1>
    <p>File peluncur cepat untuk membuka aplikasi streaming anime KuraStream di HP atau komputer.</p>
    <a class="btn btn-primary" href="${safeTarget}">Buka KuraStream Sekarang</a>
    <a class="btn btn-secondary" href="${safePwaUrl}" target="_blank" rel="noopener noreferrer">Buat File .APK di PWABuilder</a>
    <div class="note">
      <strong>Cara pasang seperti aplikasi di HP Android:</strong><br/>
      1. Buka KuraStream lewat tombol di atas di Chrome.<br/>
      2. Ketuk menu <strong>&#8942;</strong> di pojok kanan atas.<br/>
      3. Pilih <strong>Instal aplikasi / Tambahkan ke layar utama</strong>.
    </div>
  </main>
</body>
</html>`;
}

export function PWAInstallButton() {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [copied, setCopied] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  const [copiedHtml, setCopiedHtml] = useState(false);

  const handleDownloadHtml = () => {
    try {
      const html = buildLauncherHtml(APP_PUBLIC_URL);
      const blob = new Blob([html], {type: 'text/html;charset=utf-8'});
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'KuraStream.html';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      setDownloaded(true);
      setTimeout(() => setDownloaded(false), 3000);
    } catch {
      // Fallback: leave copy HTML button visible
      setShowGuide(true);
    }
  };

  const handleCopyHtml = async () => {
    try {
      await navigator.clipboard.writeText(buildLauncherHtml(APP_PUBLIC_URL));
      setCopiedHtml(true);
      setTimeout(() => setCopiedHtml(false), 2500);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(APP_PUBLIC_URL);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard may be blocked in sandboxed iframe
    }
  };

  return (
    <div className="liquid-glass-subtle rounded-3xl p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-sky-500/20 text-sky-300 border border-sky-400/35">
            <Smartphone className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="font-display text-sm font-bold text-white">
              {isInstalled ? 'KuraStream Sudah Terpasang' : 'Pasang di HP / Unduh Launcher HTML'}
            </p>
            <p className="text-xs text-zinc-300">
              {isInstalled
                ? 'Aplikasi sudah berjalan dalam mode layar penuh.'
                : 'Unduh file KuraStream.html langsung dari sini atau instal lewat browser.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {!isInstalled && isInstallable && (
            <button
              type="button"
              onClick={() => void install()}
              className="liquid-glass-orange inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-4 text-xs font-bold text-white"
            >
              <Download className="h-3.5 w-3.5" />
              Pasang
            </button>
          )}
          <button
            type="button"
            onClick={handleDownloadHtml}
            className="liquid-glass-orange inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-4 text-xs font-bold text-white"
          >
            {downloaded ? <Check className="h-3.5 w-3.5" /> : <Download className="h-3.5 w-3.5" />}
            {downloaded ? 'Terunduh!' : 'Unduh HTML'}
          </button>
          <button
            type="button"
            onClick={() => setShowGuide((v) => !v)}
            className="liquid-glass-subtle inline-flex min-h-[40px] items-center gap-1.5 rounded-full px-4 text-xs font-semibold text-sky-200 hover:bg-white/[0.12]"
          >
            {isIOS ? 'Panduan iOS' : 'Info APK'}
          </button>
        </div>
      </div>

      {showGuide && (
        <div className="rounded-2xl border border-white/10 bg-black/35 p-3.5 space-y-2.5 text-xs text-zinc-300">
          <p className="leading-relaxed">
            {isIOS ? (
              <>
                Di Safari: tekan ikon <strong className="text-white">Share</strong> lalu pilih{' '}
                <strong className="text-white">Add to Home Screen</strong>.
              </>
            ) : (
              <>
                Tombol <strong className="text-white">Unduh HTML</strong> membuat file{' '}
                <strong className="text-white">KuraStream.html</strong> langsung di perangkatmu tanpa
                bergantung pada link server. Untuk file <strong className="text-white">.apk</strong>{' '}
                Android, pastikan aplikasi sudah dipublikasikan dulu lalu buka{' '}
                <strong className="text-sky-300">PWABuilder</strong>.
              </>
            )}
          </p>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopyLink()}
              className="liquid-glass-subtle inline-flex min-h-[36px] items-center gap-1.5 rounded-xl px-3 text-[11px] font-semibold text-white hover:bg-white/[0.12]"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Link Disalin' : 'Salin Link'}
            </button>

            <button
              type="button"
              onClick={() => void handleCopyHtml()}
              className="liquid-glass-subtle inline-flex min-h-[36px] items-center gap-1.5 rounded-xl px-3 text-[11px] font-semibold text-white hover:bg-white/[0.12]"
            >
              {copiedHtml ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
              {copiedHtml ? 'Kode HTML Disalin' : 'Salin Kode HTML'}
            </button>

            <a
              href={PWABUILDER_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-sky-500/20 border border-sky-400/35 px-3 text-[11px] font-semibold text-sky-200 hover:bg-sky-500/30"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Buka PWABuilder (APK)
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
