/**
 * QueuePanel Component (Slide-Over Glass Drawer)
 * - Clean obsidian glass drawer matching Editorial Dark Minimalist aesthetic
 * - Now playing summary, reorder/remove/clear controls, and upcoming queue
 */

import React from 'react';
import { Trash2, X, ChevronUp, ChevronDown } from 'lucide-react';
import type { BackendRadioheadTrack } from '../api/backend';
import { TrackMenu } from './TrackMenu';

interface QueuePanelProps {
  activeTrack: BackendRadioheadTrack;
  isPlaying: boolean;
  manualQueue: BackendRadioheadTrack[];
  upcomingTracks: BackendRadioheadTrack[];
  isShuffle: boolean;
  isTrackCached?: (track: BackendRadioheadTrack) => boolean;
  onPlayQueuedTrack: (index: number) => void;
  onRemoveQueuedTrack: (index: number) => void;
  onMoveQueuedTrack: (fromIndex: number, toIndex: number) => void;
  onClearQueue: () => void;
  onSelectUpcomingTrack: (track: BackendRadioheadTrack) => void;
  onClose?: () => void;
  /** 'bare' drops the card chrome (used inside the mobile player sheet). */
  variant?: 'card' | 'bare';
}

export const QueuePanel: React.FC<QueuePanelProps> = ({
  activeTrack,
  manualQueue,
  upcomingTracks,
  isShuffle,
  isTrackCached,
  onPlayQueuedTrack,
  onRemoveQueuedTrack,
  onMoveQueuedTrack,
  onClearQueue,
  onSelectUpcomingTrack,
  onClose,
  variant = 'card',
}) => {
  const isBare = variant === 'bare';
  const formatDuration = (ms: number) => {
    if (!ms || ms <= 0) return '3:45';
    const totalSec = Math.floor(ms / 1000);
    const min = Math.floor(totalSec / 60);
    const sec = totalSec % 60;
    return `${min}:${sec < 10 ? '0' : ''}${sec}`;
  };

  return (
    <section
      aria-label="Antrian Pemutaran"
      className={`w-full h-full flex flex-col overflow-hidden select-none ${isBare ? '' : 'kasatune-glass-drawer rounded-2xl'}`}
    >
      {/* Header */}
      <div className={`h-12 flex items-center justify-between flex-shrink-0 ${isBare ? 'px-5' : 'px-4 sm:px-5 border-b border-white/[0.06]'}`}>
        <span className="text-xs font-semibold text-[#FAFAFA] tracking-tight">
          Antrian{manualQueue.length > 0 ? ` (${manualQueue.length})` : ''}
        </span>

        <div className="flex items-center gap-1.5">
          {manualQueue.length > 0 && (
            <button
              type="button"
              onClick={onClearQueue}
              className="h-7 px-2 rounded-lg text-[11px] font-medium text-[#8E8E93] hover:text-[#FAFAFA] flex items-center gap-1 transition-colors"
              title="Kosongkan antrian"
            >
              <Trash2 className="w-3 h-3" aria-hidden="true" />
              <span>Bersihkan</span>
            </button>
          )}

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="hidden lg:flex w-8 h-8 rounded-lg items-center justify-center text-[#8E8E93] hover:text-[#FAFAFA] transition-colors"
              aria-label="Tutup antrian"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Scrollable Body */}
      <div className={`flex-1 overflow-y-auto custom-scrollbar space-y-6 ${isBare ? 'px-3 pt-1 pb-6' : 'px-4 pt-4 pb-28 md:pb-24'}`}>
        {/* Sedang Diputar */}
        <div className="space-y-2">
          <p className="text-[11px] font-medium text-[#8E8E93]">
            Sedang Diputar
          </p>
          <div className="p-2.5 rounded-xl bg-white/[0.05] flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg overflow-hidden bg-[#101015] flex-shrink-0">
              <img
                src={activeTrack.coverUrl}
                alt={activeTrack.title}
                width={40}
                height={40}
                className="w-full h-full object-cover"
                onError={(e) => {
                  (e.currentTarget as HTMLElement).style.display = 'none';
                }}
              />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-[#FF6B35] truncate">
                {activeTrack.title}
              </p>
              <p className="text-[11px] text-[#8E8E93] truncate mt-0.5">
                {activeTrack.artist}
              </p>
            </div>
            <span className="text-[11px] font-mono tabular-nums text-[#8E8E93] flex-shrink-0">
              {formatDuration(activeTrack.durationMs)}
            </span>
          </div>
        </div>

        {/* Berikutnya di Antrian */}
        <div className="space-y-2">
          <p className="text-[11px] font-medium text-[#8E8E93]">
            Berikutnya di Antrian ({manualQueue.length})
          </p>

          {manualQueue.length === 0 ? (
            <div className="py-5 text-xs text-[#8E8E93]">
              Antrian kosong. Tambahkan lagu apa saja untuk diputar berurutan.
            </div>
          ) : (
            <div className="space-y-1">
              {manualQueue.map((item, idx) => {
                const cached = isTrackCached ? isTrackCached(item) : false;
                return (
                  <div
                    key={`${item.id}-${idx}`}
                    className="group p-2 rounded-xl hover:bg-white/[0.04] flex items-center justify-between gap-2 transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => onPlayQueuedTrack(idx)}
                      className="flex items-center gap-2.5 min-w-0 flex-1 text-left"
                    >
                      <div className="w-9 h-9 rounded-lg overflow-hidden bg-[#101015] flex-shrink-0">
                        <img
                          src={item.coverUrl}
                          alt={item.title}
                          width={36}
                          height={36}
                          className="w-full h-full object-cover kasatune-photo"
                          onError={(e) => {
                            (e.currentTarget as HTMLElement).style.display = 'none';
                          }}
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-medium text-[#FAFAFA] truncate">
                          {item.title}
                        </p>
                        <p className="text-[11px] text-[#8E8E93] truncate mt-0.5">
                          {item.artist}
                          {cached ? ' · Cached' : ''}
                        </p>
                      </div>
                    </button>

                    <div className="flex items-center gap-0.5 flex-shrink-0">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => onMoveQueuedTrack(idx, idx - 1)}
                        className={`p-1.5 rounded-lg ${idx === 0 ? 'text-white/15' : 'text-[#8E8E93] hover:text-[#FAFAFA]'}`}
                        aria-label="Naikkan urutan"
                      >
                        <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === manualQueue.length - 1}
                        onClick={() => onMoveQueuedTrack(idx, idx + 1)}
                        className={`p-1.5 rounded-lg ${idx === manualQueue.length - 1 ? 'text-white/15' : 'text-[#8E8E93] hover:text-[#FAFAFA]'}`}
                        aria-label="Turunkan urutan"
                      >
                        <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <TrackMenu track={item} size="sm" alwaysVisible />
                      <button
                        type="button"
                        onClick={() => onRemoveQueuedTrack(idx)}
                        className="p-1.5 rounded-lg text-[#8E8E93] hover:text-[#FF6B35]"
                        aria-label="Hapus dari antrian"
                      >
                        <X className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Auto Up Next */}
        {upcomingTracks.length > 0 && (
          <div className="space-y-2 pt-2 border-t border-white/[0.06]">
            <p className="text-[11px] font-medium text-[#8E8E93]">
              {isShuffle ? 'Urutan Acak Berikutnya' : 'Putar Selanjutnya'}
            </p>

            <div className="divide-y divide-white/[0.04]">
              {upcomingTracks.slice(0, 15).map((item, idx) => (
                <div key={`${item.id}-up-${idx}`} className="flex items-center gap-1 rounded-xl hover:bg-white/[0.04] transition-colors">
                <button
                  type="button"
                  onClick={() => onSelectUpcomingTrack(item)}
                  className="group flex-1 min-w-0 text-left py-2 px-1 flex items-center justify-between gap-2.5"
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <span className="text-[11px] font-mono tabular-nums text-[#8E8E93] w-4 text-center flex-shrink-0">
                      {idx + 1}
                    </span>
                    <div className="w-9 h-9 rounded-lg overflow-hidden bg-[#101015] flex-shrink-0">
                      <img
                        src={item.coverUrl}
                        alt={item.title}
                        width={36}
                        height={36}
                        className="w-full h-full object-cover kasatune-photo"
                        onError={(e) => {
                          (e.currentTarget as HTMLElement).style.display = 'none';
                        }}
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium text-[#FAFAFA] truncate">
                        {item.title}
                      </p>
                      <p className="text-[11px] text-[#8E8E93] truncate mt-0.5">
                        {item.artist}
                      </p>
                    </div>
                  </div>

                  <span className="text-[11px] font-mono tabular-nums text-[#8E8E93]">
                    {formatDuration(item.durationMs)}
                  </span>
                </button>
                <TrackMenu track={item} size="sm" alwaysVisible />
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
