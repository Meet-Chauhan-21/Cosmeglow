import React, { useState } from 'react';
import { ImageOff, ImagePlus, Loader2, RefreshCw, X } from 'lucide-react';

interface ImageUploadProps {
  id?: string;
  /** What the picture is, e.g. "Main photo" */
  label: string;
  value?: string;
  onFile: (file: File) => void;
  /** Leave out when the picture can only be replaced */
  onRemove?: () => void;
  uploading?: boolean;
  disabled?: boolean;
  error?: boolean;
  /** Shape of the box, e.g. "aspect-square" */
  shape?: string;
  fit?: 'object-contain' | 'object-cover';
}

const cornerButton =
  'inline-flex items-center justify-center w-8 h-8 pointer-coarse:w-10 pointer-coarse:h-10 rounded-lg bg-white/95 border border-slate-200 text-slate-600 transition-colors cursor-pointer focus-within:outline-2 focus-within:outline-slate-900';

/** Picture box: click to add a picture, or replace / remove the one that is there. */
export const ImageUpload: React.FC<ImageUploadProps> = ({
  id,
  label,
  value,
  onFile,
  onRemove,
  uploading = false,
  disabled = false,
  error = false,
  shape = 'aspect-square',
  fit = 'object-contain',
}) => {
  const [failedSrc, setFailedSrc] = useState<string>();

  const input = (
    <input
      id={id}
      type="file"
      accept="image/jpeg,image/png,image/webp"
      aria-label={`${value ? 'Replace' : 'Add'} ${label}`}
      disabled={uploading || disabled}
      className="sr-only"
      onChange={(e) => {
        const file = e.target.files?.[0];
        // Lets the same file be picked again
        e.target.value = '';
        if (file) onFile(file);
      }}
    />
  );

  return (
    <div
      className={`relative ${shape} rounded-lg overflow-hidden border bg-slate-50 ${
        value ? '' : 'border-dashed'
      } ${error ? 'border-red-500' : value ? 'border-slate-200' : 'border-slate-300 hover:border-slate-400'}`}
    >
      {value ? (
        <>
          {failedSrc === value ? (
            <div className="w-full h-full flex flex-col items-center justify-center gap-1.5 p-2 text-center text-xs text-slate-500">
              <ImageOff size={20} />
              Picture is missing, please upload it again
            </div>
          ) : (
            <img src={value} alt={label} onError={() => setFailedSrc(value)} className={`w-full h-full ${fit}`} />
          )}
          <div className="absolute top-1.5 right-1.5 flex gap-1.5">
            <label title={`Replace ${label}`} className={`${cornerButton} hover:text-slate-900 hover:bg-white`}>
              <RefreshCw size={15} />
              {input}
            </label>
            {onRemove && (
              <button
                type="button"
                title={`Remove ${label}`}
                aria-label={`Remove ${label}`}
                disabled={uploading || disabled}
                onClick={onRemove}
                className={`${cornerButton} hover:text-red-600 hover:bg-white`}
              >
                <X size={16} />
              </button>
            )}
          </div>
        </>
      ) : (
        <label className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 p-2 text-center text-xs text-slate-500 hover:text-slate-900 cursor-pointer focus-within:outline-2 focus-within:-outline-offset-2 focus-within:outline-slate-900 rounded-lg">
          <ImagePlus size={20} />
          Add {label}
          {input}
        </label>
      )}
      {uploading && (
        <div className="absolute inset-0 bg-white/80 flex items-center justify-center" role="status" aria-label="Uploading">
          <Loader2 size={20} className="animate-spin text-slate-600" />
        </div>
      )}
    </div>
  );
};

export default ImageUpload;
