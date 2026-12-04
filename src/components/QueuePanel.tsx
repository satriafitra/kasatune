/**
 * QueuePanel Component
 * Obsidian Queue (Antrian) panel matching Kasatune DESIGN.md:
 * - Solid #111114 surface with crisp borders & hover cover zoom
 * - Manual queue reorder/remove/clear controls + upcoming cache-ready tracks
 */

import React from 'react';
import { ListMusic, Trash2, X, ChevronUp, ChevronDown, Play } from 'lucide-react';
import type { BackendRadioheadTrack } from '../api/backend';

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
}) => {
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
      className="w-full h-full bg-[#111114] rounded-2xl border border-white/[0.08] flex flex-col overflow-hidden select-none"
    >
      {/* Header */}
      <div className="min-h-[50px] px-4 sm:px-5 py-2.5 flex items-center justify-between border-b border-white/[0.06] flex-shrink-0 bg-[#0D0D0F]">
        <div className="flex items-center gap-2 min-w-0">
          <ListMusic className="w-4 h-4 text-[#CE7F20] flex-shrink-0" aria-hidden="true" />
          <span className="font-semibold text-[11px] uppercase tracking-[0.12em] text-[#CE7F20]">
            Antrian
          </span>
          {manualQueue.length > 0 && (
            <span className="text-xs font-mono tabular-nums text-[#A69B8F]">
              &middot; {manualQueue.length}
            </span>
          )}
        </div>

        {manualQueue.length > 0 && (
          <button
            type="button"
            onClick={onClearQueue}
            className="h-8 px-2.5 rounded-lg text-[11px] font-medium text-[#A69B8F] hover:text-[#F5EBDD] border border-white/[0.08] flex items-center gap-1 transition-colors"
            title="Kosongkan antrian"
          >
            <Trash2 className="w-3 h-3" aria-hidden="true" />
            <span>Bersihkan</span>
          </button>
        )}
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto px-3.5 pt-3.5 pb-28 md:pb-24 space-y-5 custom-scrollbar">
        {/* 1. Sedang Diputar */}
        <div className="space-y-1.5">
          <p className="text-[11px] font-semibold text-[#847A70] px-1">
            Sedang Diputar
          </p>
          <div className="p-2.5 rounded-xl bg-[#53341A]/35 border border-[#CE7F20]/45 flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-lg overflow-hidden bg-[#0D0D0F] border border-white/[0.08] flex-shrink-0">
              <img
                src={activeTrack.coverUrl}
                alt={activeTrack.title}
                width={40}
                height={40}
                className="w-full h-full object-cover block"
                onError={(e) => {
                  (e.currentTarget as HTMLElement).style.display = 'none';
                }}
              />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-[#CE7F20] truncate leading-tight">
                {activeTrack.title}
              </p>
              <p className="text-[11px] text-[#A69B8F] truncate mt-0.5">
                {activeTrack.artist}
              </p>
            </div>
            <span className="text-[11px] font-mono tabular-nums text-[#A69B8F] flex-shrink-0">
              {formatDuration(activeTrack.durationMs)}
            </span>
          </div>
        </div>

        {/* 2. Manual User Queue */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between px-1">
            <p className="text-[11px] font-semibold text-[#847A70]">
              Berikutnya di Antrian ({manualQueue.length})
            </p>
          </div>

          {manualQueue.length === 0 ? (
            <div className="p-4 rounded-xl bg-[#161619] border border-white/[0.07] text-center">
              <p className="text-xs text-[#A69B8F]">Antrian masih kosong.</p>
              <p className="text-[11px] text-[#847A70] mt-1 leading-relaxed">
                Tekan tombol tambah antrian pada lagu untuk memutarnya berurutan.
              </p>
            </div>
          ) : (
            <div className="space-y-1.5">
              {manualQueue.map((item, idx) => {
                const cached = isTrackCached ? isTrackCached(item) : false;
                return (
                  <div
                    key={`${item.id}-${idx}`}
                    className="group p-2 rounded-xl bg-[#17171B] border border-white/[0.07] hover:border-[#CE7F20]/35 flex items-center justify-between gap-2 transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => onPlayQueuedTrack(idx)}
                      className="flex items-center gap-2.5 min-w-0 flex-1 text-left"
                    >
                      <div className="w-9 h-9 rounded-lg overflow-hidden bg-[#0D0D0F] flex-shrink-0 relative">
                        <img
                          src={item.coverUrl}
                          alt={item.title}
                          width={36}
                          height={36}
                          className="w-full h-full object-cover block kasatune-photo"
                          onError={(e) => {
                            (e.currentTarget as HTMLElement).style.display = 'none';
                          }}
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <p className="text-xs font-medium text-[#F5EBDD] truncate leading-tight">
                            {item.title}
                          </p>
                          {cached && (
                            <span
                              className="w-1.5 h-1.5 rounded-full bg-[#607938] flex-shrink-0"
                              title="Audio tersimpan di cache"
                            />
                          )}
                        </div>
                        <p className="text-[11px] text-[#A69B8F] truncate mt-0.5">
                          {item.artist}
                        </p>
                      </div>
                    </button>

                    <div className="flex items-center gap-0.5 flex-shrink-0">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => onMoveQueuedTrack(idx, idx - 1)}
                        className={`p-1.5 rounded-lg ${idx === 0 ? 'text-[#423D37]' : 'text-[#A69B8F] hover:text-[#F5EBDD]'}`}
                        title="Naikkan urutan"
                        aria-label="Naikkan urutan"
                      >
                        <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === manualQueue.length - 1}
                        onClick={() => onMoveQueuedTrack(idx, idx + 1)}
                        className={`p-1.5 rounded-lg ${idx === manualQueue.length - 1 ? 'text-[#423D37]' : 'text-[#A69B8F] hover:text-[#F5EBDD]'}`}
                        title="Turunkan urutan"
                        aria-label="Turunkan urutan"
                      >
                        <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveQueuedTrack(idx)}
                        className="p-1.5 rounded-lg text-[#A69B8F] hover:text-[#CE7F20]"
                        title="Hapus dari antrian"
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

        {/* 3. Auto Up Next */}
        {upcomingTracks.length > 0 && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between px-1">
              <p className="text-[11px] font-semibold text-[#847A70]">
                {isShuffle ? 'Urutan Acak Berikutnya' : 'Putar Selanjutnya'}
              </p>
              <span className="text-[10px] text-[#607938] font-medium">
                Cache aktif
              </span>
            </div>

            <div className="divide-y divide-white/[0.04]">
              {upcomingTracks.slice(0, 15).map((item, idx) => {
                const cached = isTrackCached ? isTrackCached(item) : false;
                return (
                  <button
                    key={`${item.id}-up-${idx}`}
                    type="button"
                    onClick={() => onSelectUpcomingTrack(item)}
                    className="group w-full text-left py-2 px-1.5 rounded-xl hover:bg-white/[0.04] flex items-center justify-between gap-2.5 transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <span className="text-[11px] font-mono tabular-nums text-[#847A70] w-4 text-center flex-shrink-0">
                        {idx + 1}
                      </span>
                      <div className="w-9 h-9 rounded-lg overflow-hidden bg-[#17171B] flex-shrink-0">
                        <img
                          src={item.coverUrl}
                          alt={item.title}
                          width={36}
                          height={36}
                          className="w-full h-full object-cover block kasatune-photo"
                          onError={(e) => {
                            (e.currentTarget as HTMLElement).style.display = 'none';
                          }}
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <p className="text-xs font-medium text-[#F5EBDD] truncate leading-tight">
                            {item.title}
                          </p>
                          {cached && (
                            <span
                              className="w-1.5 h-1.5 rounded-full bg-[#607938] flex-shrink-0"
                              title="Tersimpan di cache"
                            />
                          )}
                        </div>
                        <p className="text-[11px] text-[#A69B8F] truncate mt-0.5">
                          {item.artist}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 flex-shrink-0">
                      <Play className="w-3 h-3 text-[#847A70] group-hover:text-[#CE7F20]" aria-hidden="true" />
                      <span className="text-[11px] font-mono tabular-nums text-[#847A70]">
                        {formatDuration(item.durationMs)}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
