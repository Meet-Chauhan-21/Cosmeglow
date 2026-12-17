import React from 'react';
import { Loader2, Upload } from 'lucide-react';
import { buttonClass, type ButtonSize, type ButtonVariant } from './buttonStyles';

interface UploadButtonProps {
  children: React.ReactNode;
  onFiles: (files: File[]) => void;
  accept?: string;
  multiple?: boolean;
  uploading?: boolean;
  disabled?: boolean;
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
}

/** File picker that looks like the other buttons. */
export const UploadButton: React.FC<UploadButtonProps> = ({
  children,
  onFiles,
  accept = 'image/jpeg,image/png,image/webp',
  multiple = false,
  uploading = false,
  disabled = false,
  variant = 'secondary',
  size = 'md',
  className = '',
}) => {
  const blocked = uploading || disabled;
  return (
    <label
      className={`${buttonClass(variant, size)} focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-slate-900 ${
        blocked ? 'opacity-50 pointer-events-none' : ''
      } ${className}`}
    >
      {uploading ? <Loader2 size={16} className="animate-spin shrink-0" /> : <Upload size={16} className="shrink-0" />}
      {uploading ? 'Uploading...' : children}
      <input
        type="file"
        accept={accept}
        multiple={multiple}
        disabled={blocked}
        className="sr-only"
        onChange={(e) => {
          const files = Array.from(e.target.files || []);
          // Lets the same file be picked again
          e.target.value = '';
          if (files.length > 0) onFiles(files);
        }}
      />
    </label>
  );
};

export default UploadButton;
