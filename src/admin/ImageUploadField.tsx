import React, { useRef, useState } from 'react';
import { ImagePlus, Link2, Loader2, X } from 'lucide-react';
import { uploadImageAsset, type UploadFolder } from '../firebase/uploadImage';

interface ImageUploadFieldProps {
  label: string;
  value: string;
  onChange: (url: string) => void;
  folder: UploadFolder;
  maxDim?: number;
  placeholder?: string;
  required?: boolean;
  aspect?: 'square' | 'wide' | 'banner';
}

export function ImageUploadField({
  label,
  value,
  onChange,
  folder,
  maxDim = 640,
  placeholder = 'Or paste image URL (optional)',
  required = false,
  aspect = 'square',
}: ImageUploadFieldProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [uploadedInfo, setUploadedInfo] = useState('');

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Reset input so the same photo can be picked again if needed
    e.target.value = '';
    if (!file) return;

    setError('');
    setUploadedInfo('');
    setUploading(true);
    try {
      const result = await uploadImageAsset(file, folder, maxDim);
      onChange(result.url);
      setUploadedInfo(file.name ? `Uploaded: ${file.name}` : 'Image uploaded');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to upload image.');
    } finally {
      setUploading(false);
    }
  };

  const previewSrc = value.startsWith('/src/assets/') ? `.${value}` : value;
  const isDataUrl = value.startsWith('data:');

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
          {label} {required && <span className="text-[#e11d2e]">*</span>}
        </span>
        <button
          type="button"
          onClick={() => setShowUrlInput((prev) => !prev)}
          className="inline-flex items-center gap-1 text-[10px] font-bold text-blue-600 dark:text-blue-400 hover:underline"
        >
          <Link2 className="h-3 w-3" />
          {showUrlInput ? 'Hide URL' : 'Paste URL'}
        </button>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileChange}
        className="sr-only"
        aria-label={label}
      />

      {value ? (
        <div className="relative flex items-center gap-3 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/70 p-2.5">
          <div
            className={`relative shrink-0 overflow-hidden rounded-xl bg-slate-900 border border-slate-200/50 dark:border-slate-700 ${
              aspect === 'banner'
                ? 'h-14 w-[134px] aspect-[720/300]'
                : aspect === 'wide'
                ? 'h-16 w-28'
                : 'h-16 w-16'
            }`}
          >
            <img
              src={previewSrc}
              alt="Preview"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          </div>

          <div className="min-w-0 flex-1 space-y-1.5">
            <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 truncate">
              {uploadedInfo || (isDataUrl ? 'Uploaded photo ready' : 'Image link ready')}
            </p>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex h-7 items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition disabled:opacity-60"
              >
                {uploading ? <Loader2 className="h-3 w-3 animate-spin" /> : <ImagePlus className="h-3 w-3" />}
                {uploading ? 'Uploading...' : 'Change'}
              </button>
              <button
                type="button"
                onClick={() => {
                  onChange('');
                  setUploadedInfo('');
                  setError('');
                }}
                className="inline-flex h-7 items-center gap-1 rounded-lg bg-red-50 dark:bg-red-500/15 px-2.5 text-[11px] font-bold text-red-600 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-500/25 transition"
              >
                <X className="h-3 w-3" />
                Remove
              </button>
            </div>
          </div>
        </div>
      ) : (
        <button
          type="button"
          disabled={uploading}
          onClick={() => fileInputRef.current?.click()}
          className="flex w-full items-center justify-center gap-2.5 rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/60 px-4 py-4 text-center hover:border-blue-500 dark:hover:border-blue-400 hover:bg-blue-50/50 dark:hover:bg-blue-500/10 transition disabled:opacity-60"
        >
          {uploading ? (
            <>
              <Loader2 className="h-5 w-5 animate-spin text-blue-600 dark:text-blue-400" />
              <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                Uploading image...
              </span>
            </>
          ) : (
            <>
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-100 dark:bg-blue-500/20 text-blue-600 dark:text-blue-300">
                <ImagePlus className="h-4.5 w-4.5" />
              </span>
              <span className="text-left">
                <span className="block text-xs font-extrabold text-slate-800 dark:text-slate-100">
                  Upload from Phone / Gallery
                </span>
                <span className="block text-[10px] text-slate-500 dark:text-slate-400">
                  PNG, JPG, WEBP, GIF supported (max 15 MB)
                </span>
              </span>
            </>
          )}
        </button>
      )}

      {(showUrlInput || (value && !isDataUrl)) && (
        <input
          type="text"
          placeholder={placeholder}
          value={isDataUrl ? '' : value}
          onChange={(e) => {
            setUploadedInfo('');
            onChange(e.target.value);
          }}
          className="h-9 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs text-slate-900 dark:text-white"
        />
      )}

      {error && (
        <p className="text-[11px] font-semibold text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}
