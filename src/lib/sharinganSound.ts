/**
 * Static HTML5 <audio> player for the Obito Sharingan 3-Tomoe -> Mangekyou (Kamui) SFX.
 * Uses a real same-origin WAV file (/audio/sharingan-obito.wav, 431 KB, 10s, peak=0.973)
 * attached to document.body to avoid blob: CSP blocks, AudioContext suspension, and
 * detached-element playback drops on Android Chrome, iOS Safari, and WebView.
 */

export const SHARINGAN_AUDIO_URL = '/audio/sharingan-obito.wav';

export interface SharinganAudioResult {
  ok: boolean;
  error?: string;
}

let sharedAudioEl: HTMLAudioElement | null = null;

export function getSharinganAudioElement(): HTMLAudioElement | null {
  if (typeof window === 'undefined' || typeof document === 'undefined') return null;

  if (!sharedAudioEl) {
    const audio = document.createElement('audio');
    audio.src = SHARINGAN_AUDIO_URL;
    audio.loop = true;
    audio.preload = 'auto';
    audio.volume = 1;
    audio.muted = false;
    audio.setAttribute('playsinline', 'true');
    audio.setAttribute('webkit-playsinline', 'true');
    audio.style.display = 'none';
    audio.setAttribute('aria-hidden', 'true');
    document.body.appendChild(audio);
    sharedAudioEl = audio;
  } else if (!document.body.contains(sharedAudioEl)) {
    document.body.appendChild(sharedAudioEl);
  }

  return sharedAudioEl;
}

export async function startSharinganAudioFromGesture(): Promise<SharinganAudioResult> {
  const audio = getSharinganAudioElement();
  if (!audio) {
    return {ok: false, error: 'Audio tidak tersedia di perangkat ini'};
  }

  try {
    if (audio.error) {
      audio.src = SHARINGAN_AUDIO_URL;
      audio.load();
    }

    // Guard currentTime reset so mobile browsers do not throw InvalidStateError when readyState === 0
    if (audio.readyState > 0) {
      try {
        audio.currentTime = 0;
      } catch {
        // Safe to ignore seek failures before metadata finishes loading
      }
    }

    audio.muted = false;
    audio.volume = 1;

    await audio.play();
    return {ok: true};
  } catch (err) {
    const name = err instanceof Error ? err.name : '';
    if (name === 'NotAllowedError') {
      return {ok: false, error: 'Diblokir browser — ketuk tombol Suara lagi'};
    }
    if (name === 'NotSupportedError') {
      return {ok: false, error: 'File suara gagal dimuat'};
    }
    return {ok: false, error: 'Gagal memutar suara — cek volume media HP'};
  }
}

export function stopSharinganAudio(): void {
  if (!sharedAudioEl) return;
  try {
    sharedAudioEl.pause();
    if (sharedAudioEl.readyState > 0) {
      sharedAudioEl.currentTime = 0;
    }
  } catch {
    // Ignore pause/reset errors
  }
}
