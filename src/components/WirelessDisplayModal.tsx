import { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  Check,
  Copy,
  ExternalLink,
  Monitor,
  Tv,
  Wifi,
  X,
} from 'lucide-react';

interface WirelessDisplayModalProps {
  isOpen: boolean;
  onClose: () => void;
  roomCode: string;
  onChangeRoomCode: (code: string) => void;
  connectionStatus: 'connecting' | 'connected' | 'reconnecting';
  connectedDisplays: number;
  connectedControllers: number;
  onSwitchToTvMode: () => void;
}

export function WirelessDisplayModal({
  isOpen,
  onClose,
  roomCode,
  onChangeRoomCode,
  connectionStatus,
  connectedDisplays,
  connectedControllers,
  onSwitchToTvMode,
}: WirelessDisplayModalProps) {
  const [draftRoom, setDraftRoom] = useState(roomCode);
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const tvUrl = `${window.location.origin}/?mode=display&room=${encodeURIComponent(roomCode)}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(tvUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored
    }
  };

  const handleApplyRoom = (e: React.FormEvent) => {
    e.preventDefault();
    if (draftRoom.trim()) {
      onChangeRoomCode(draftRoom);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Integrasi Papan Skor & TV Digital Nirkabel"
    >
      <div className="w-full max-w-2xl rounded-2xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <Tv className="w-6 h-6 text-emerald-500" />
            <div>
              <h2 className="font-display font-bold text-2xl tracking-wide">
                Integrasi TV Digital & Papan Skor Nirkabel
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                Sinkronisasi waktu tembak, lampu sinyal, dan skor secara real-time melalui jaringan Wi-Fi
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            aria-label="Tutup"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
          {/* Left: QR Code for Smart TV / Second Screen */}
          <div className="flex flex-col items-center justify-center p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
            <div className="p-3 bg-white rounded-xl">
              <QRCodeSVG value={tvUrl} size={172} level="M" />
            </div>
            <p className="text-xs text-center text-slate-600 dark:text-slate-300 mt-3 leading-relaxed">
              Scan QR Code dengan perangkat TV/Tablet/Browser layar besar untuk menampilkan timer secara nirkabel.
            </p>
          </div>

          {/* Right: Room Pairing & Live Telemetry */}
          <div className="space-y-4">
            {/* Live WebSocket Status */}
            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 space-y-1.5">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                  <Wifi
                    className={`w-4 h-4 ${
                      connectionStatus === 'connected'
                        ? 'text-emerald-500'
                        : 'text-amber-500'
                    }`}
                  />
                  Status Koneksi Real-Time
                </span>
                <span
                  className={
                    connectionStatus === 'connected'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-amber-600 dark:text-amber-400'
                  }
                >
                  {connectionStatus === 'connected'
                    ? 'Terhubung'
                    : 'Menghubungkan...'}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 pt-1 border-t border-slate-200 dark:border-slate-800">
                <span>Layar TV Terhubung:</span>
                <span className="font-timer font-bold text-slate-900 dark:text-white">
                  {connectedDisplays} Layar
                </span>
              </div>
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Kontroler Wasit:</span>
                <span className="font-timer font-bold text-slate-900 dark:text-white">
                  {connectedControllers} Perangkat
                </span>
              </div>
            </div>

            {/* Room Code Form */}
            <form onSubmit={handleApplyRoom} className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                Kode Arena / Ruang Sinkronisasi
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={draftRoom}
                  onChange={(e) => setDraftRoom(e.target.value.toUpperCase())}
                  maxLength={12}
                  placeholder="ARENA-01"
                  className="flex-1 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-timer font-bold text-sm uppercase"
                />
                <button
                  type="submit"
                  className="px-3.5 py-2 rounded-xl bg-slate-800 dark:bg-slate-700 text-white text-xs font-bold hover:bg-slate-700 dark:hover:bg-slate-600 cursor-pointer"
                >
                  Ganti Kode
                </button>
              </div>
            </form>

            {/* URL Copy & Open TV */}
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={tvUrl}
                  className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950 text-xs font-mono truncate"
                />
                <button
                  type="button"
                  onClick={handleCopy}
                  className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-500" />
                      <span>Disalin</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Salin</span>
                    </>
                  )}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                <a
                  href={tvUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Buka Layar TV</span>
                </a>
                <button
                  type="button"
                  onClick={() => {
                    onSwitchToTvMode();
                    onClose();
                  }}
                  className="px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Monitor className="w-3.5 h-3.5" />
                  <span>Mode TV di Sini</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
