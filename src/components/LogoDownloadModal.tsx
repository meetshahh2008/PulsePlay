import { Download, X } from 'lucide-react';
import { useState } from 'react';

const LOGO_IMAGE_URL = '/src/assets/images/pulseplay_logo_mark_1798042201341.jpg';

const SVG_LOGO_MARK = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 64 64" fill="none">
  <defs>
    <linearGradient id="pulsePlayGrad" x1="6" y1="32" x2="58" y2="32" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#EA580C" />
      <stop offset="48%" stop-color="#F97316" />
      <stop offset="78%" stop-color="#FDBA74" />
      <stop offset="100%" stop-color="#FFF7ED" />
    </linearGradient>
  </defs>
  <path d="M31 24.5V17.4C31 13.7 35 11.4 38.2 13.3L55.2 27.9C58.2 30 58.2 34.4 55.2 36.5L38.2 50.7C35 52.6 31 50.3 31 46.6V39.5" stroke="url(#pulsePlayGrad)" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round" />
  <path d="M5 32H11.5L15 24.5L19.5 39.5L24.5 19L29 41.5L32.8 32H39" stroke="url(#pulsePlayGrad)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" />
</svg>`;

interface LogoDownloadModalProps {
  isOpen: boolean;
  onClose: () => void;
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function LogoDownloadModal({ isOpen, onClose }: LogoDownloadModalProps) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleDownloadJpg = async () => {
    setBusy('jpg');
    setError(null);
    try {
      const response = await fetch(LOGO_IMAGE_URL);
      if (!response.ok) throw new Error('Could not load logo image.');
      const blob = await response.blob();
      triggerBlobDownload(blob, 'pulseplay-logo-hd-1024.jpg');
    } catch {
      setError('Download failed in this browser context. Right-click the logo preview and choose "Save image as...".');
    } finally {
      setBusy(null);
    }
  };

  const handleDownloadPng = async (size: number) => {
    setBusy(`png-${size}`);
    setError(null);
    try {
      const img = new Image();
      img.decoding = 'async';
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('Image load failed'));
        img.src = LOGO_IMAGE_URL;
      });

      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas unavailable');

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, size, size);

      await new Promise<void>((resolve, reject) => {
        canvas.toBlob(
          (blob) => {
            if (!blob) {
              reject(new Error('PNG export failed'));
              return;
            }
            triggerBlobDownload(blob, `pulseplay-logo-hd-${size}.png`);
            resolve();
          },
          'image/png',
          1
        );
      });
    } catch {
      setError('Could not export PNG. Right-click the logo preview and choose "Save image as...".');
    } finally {
      setBusy(null);
    }
  };

  const handleDownloadSvg = () => {
    setError(null);
    const blob = new Blob([SVG_LOGO_MARK], { type: 'image/svg+xml;charset=utf-8' });
    triggerBlobDownload(blob, 'pulseplay-logo-transparent.svg');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="logo-download-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-[#111114] border border-white/10 rounded-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-white/[0.08]">
          <div>
            <p className="text-xs font-mono text-[#FB923C] mb-1">Brand Asset</p>
            <h2 id="logo-download-title" className="text-xl font-semibold text-white">
              Download PulsePlay Logo
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close logo download dialog"
            className="p-2 rounded-lg text-[#A1A1AA] hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="relative aspect-square max-w-[300px] mx-auto rounded-2xl overflow-hidden border border-white/10 bg-[#09090B]">
            <img
              src={LOGO_IMAGE_URL}
              alt="PulsePlay dark-themed HD logo mark"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>

          <p className="text-xs text-center text-[#A1A1AA]">
            Native 1024×1024 dark artwork · 2048×2048 high-res PNG · Transparent vector SVG
          </p>

          {error && (
            <p className="text-xs text-red-400 text-center">{error}</p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => void handleDownloadPng(2048)}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium rounded-lg bg-[#F97316] text-white hover:bg-[#FB923C] disabled:opacity-50 transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              {busy === 'png-2048' ? 'Exporting...' : 'HD PNG (2048px)'}
            </button>

            <button
              type="button"
              disabled={busy !== null}
              onClick={() => void handleDownloadJpg()}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium rounded-lg bg-white text-[#09090B] hover:bg-[#E4E4E7] disabled:opacity-50 transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              {busy === 'jpg' ? 'Downloading...' : 'Original JPG (1024px)'}
            </button>

            <button
              type="button"
              disabled={busy !== null}
              onClick={handleDownloadSvg}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium rounded-lg border border-white/15 text-[#F4F4F6] hover:bg-white/5 disabled:opacity-50 transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Vector SVG
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
