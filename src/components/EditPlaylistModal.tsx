/**
 * EditPlaylistModal: name, description and cover photo of a playlist
 * (user playlists and Favorites). Bottom sheet on phones, dialog on desktop.
 * Photos from the gallery are center-cropped and compressed before saving.
 */

import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Camera, Loader2, Trash2, X } from 'lucide-react';
import { fileToSquareCover } from '../utils/imageResize';

interface EditPlaylistModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  initialName: string;
  initialDescription?: string;
  initialCoverUrl?: string;
  /** Shown when there is no custom cover (e.g. the song collage). */
  fallbackCover?: React.ReactNode;
  onSave: (data: { name: string; description: string; coverUrl: string | null }) => void;
}

export const EditPlaylistModal: React.FC<EditPlaylistModalProps> = ({
  isOpen,
  onClose,
  title = 'Edit playlist',
  initialName,
  initialDescription = '',
  initialCoverUrl = '',
  fallbackCover,
  onSave,
}) => {
  const [name, setName] = useState(initialName);
  const [description, setDescription] = useState(initialDescription);
  const [coverUrl, setCoverUrl] = useState(initialCoverUrl);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);

  // Fresh form every time the sheet opens
  useEffect(() => {
    if (!isOpen) return;
    setName(initialName);
    setDescription(initialDescription);
    setCoverUrl(initialCoverUrl);
    setError(null);
    setIsProcessing(false);
  }, [isOpen, initialName, initialDescription, initialCoverUrl]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const pickFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError(null);
    setIsProcessing(true);
    try {
      setCoverUrl(await fileToSquareCover(file));
    } catch {
      setError('Couldn’t read that image. Try another photo (JPG, PNG, or WebP).');
    } finally {
      setIsProcessing(false);
    }
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Give your playlist a name.');
      nameRef.current?.focus();
      return;
    }
    onSave({ name: name.trim(), description: description.trim(), coverUrl: coverUrl || null });
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-[2px] k-fade-in"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-playlist-title"
        onClick={(e) => e.stopPropagation()}
        className="k-sheet w-full sm:max-w-[460px] max-h-[92dvh] overflow-y-auto bg-[var(--k-surface)] text-[var(--k-ink)] rounded-t-[28px] sm:rounded-[24px] border border-[var(--k-line)] shadow-[0_-20px_60px_-20px_rgba(0,0,0,0.6)] pb-[max(1.25rem,env(safe-area-inset-bottom))]"
      >
        {/* grabber (phones) */}
        <div className="sm:hidden flex justify-center pt-2.5" aria-hidden="true">
          <span className="w-10 h-1 rounded-full bg-[var(--k-track)]" />
        </div>

        <div className="flex items-center justify-between px-5 pt-3 sm:pt-5 pb-2">
          <h2 id="edit-playlist-title" className="text-[17px] font-semibold tracking-tight">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="k-press k-icon-btn w-10 h-10 -mr-2 rounded-full flex items-center justify-center text-[var(--k-muted)] hover:text-[var(--k-ink)]"
            aria-label="Close"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={submit} className="px-5 pt-2 space-y-5">
          {/* Cover */}
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="group relative w-32 h-32 sm:w-36 sm:h-36 rounded-2xl overflow-hidden bg-[var(--k-hover)] flex-shrink-0 shadow-[0_14px_30px_-14px_rgba(0,0,0,0.6)]"
              aria-label="Change playlist photo"
            >
              {coverUrl ? (
                <img src={coverUrl} alt="" className="w-full h-full object-cover" />
              ) : (
                <span className="block w-full h-full">{fallbackCover}</span>
              )}
              {isProcessing ? (
                <span className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-black/55 text-white text-xs font-medium">
                  <Loader2 className="w-6 h-6 animate-spin" aria-hidden="true" />
                  Processing…
                </span>
              ) : coverUrl || fallbackCover ? (
                <>
                  {/* desktop: reveal on hover; phones: a small camera badge so the photo stays visible */}
                  <span className="hidden sm:flex absolute inset-0 flex-col items-center justify-center gap-1.5 bg-black/45 text-white text-xs font-medium opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-200">
                    <Camera className="w-6 h-6" aria-hidden="true" />
                    Change photo
                  </span>
                  <span className="sm:hidden absolute bottom-2 right-2 w-8 h-8 rounded-full bg-black/60 text-white flex items-center justify-center backdrop-blur-sm">
                    <Camera className="w-4 h-4" aria-hidden="true" />
                  </span>
                </>
              ) : (
                <span className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 text-[var(--k-muted)] text-xs font-medium border border-dashed border-[var(--k-track)] rounded-2xl">
                  <Camera className="w-6 h-6" aria-hidden="true" />
                  Add photo
                </span>
              )}
            </button>

            <div className="flex flex-col gap-2 min-w-0">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isProcessing}
                className="k-press h-10 px-4 rounded-full bg-[var(--k-ink)] text-[var(--k-canvas)] text-[13px] font-semibold disabled:opacity-50"
              >
                Choose from gallery
              </button>
              {coverUrl && (
                <button
                  type="button"
                  onClick={() => setCoverUrl('')}
                  className="k-press h-10 px-4 rounded-full border border-[var(--k-line)] text-[13px] font-medium text-[var(--k-muted)] hover:text-[var(--k-ink)] flex items-center justify-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  Remove photo
                </button>
              )}
              <p className="text-[11px] leading-snug text-[var(--k-muted)]">Photos are cropped to a square automatically.</p>
            </div>
            <input ref={fileInputRef} type="file" accept="image/*" onChange={pickFile} className="hidden" />
          </div>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-[var(--k-muted)]">Name</span>
            <input
              ref={nameRef}
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={80}
              placeholder="Playlist name"
              className="w-full h-12 px-4 rounded-xl bg-[var(--k-hover)] border border-[var(--k-line)] text-[15px] font-medium text-[var(--k-ink)] placeholder:text-[var(--k-muted)] outline-none focus:border-[#FF5E2B] transition-colors"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-[var(--k-muted)]">Description (optional)</span>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              maxLength={200}
              placeholder="Tell people a little about this playlist"
              className="w-full px-4 py-3 rounded-xl bg-[var(--k-hover)] border border-[var(--k-line)] text-sm text-[var(--k-ink)] placeholder:text-[var(--k-muted)] outline-none focus:border-[#FF5E2B] resize-none transition-colors"
            />
          </label>

          {error && (
            <p role="alert" className="text-xs text-[#FF5A4E]">
              {error}
            </p>
          )}

          <div className="flex gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="k-press flex-1 h-12 rounded-full border border-[var(--k-line)] text-sm font-medium text-[var(--k-ink)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isProcessing}
              className="k-press flex-1 h-12 rounded-full bg-[#FF5E2B] hover:bg-[#FF7A4F] text-[#050507] text-sm font-semibold disabled:opacity-50"
            >
              Save
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
};
