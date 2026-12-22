'use client';
import { useEffect, useRef, useState } from 'react';

export function avatarUrl(file) {
  return file ? `/api/uploads/${encodeURIComponent(file)}` : '';
}

function CameraIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 8.5A2.5 2.5 0 0 1 6.5 6h2.1l1.2-1.8A1.5 1.5 0 0 1 11 3.5h2a1.5 1.5 0 0 1 1.2.7L15.4 6h2.1A2.5 2.5 0 0 1 20 8.5v9A2.5 2.5 0 0 1 17.5 20h-11A2.5 2.5 0 0 1 4 17.5v-9Z" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="12" cy="13" r="3.2" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  );
}

export default function PhotoField({
  id,
  file,
  currentSrc,
  error,
  required,
  compact = false,
  onChange,
}) {
  const inputRef = useRef(null);
  const [preview, setPreview] = useState('');
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    if (!file) {
      setPreview('');
      return undefined;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const src = preview || currentSrc || '';
  const fileName = file?.name || '';

  function pickFile(next) {
    if (!next) return;
    onChange(next);
  }

  function onDrop(e) {
    e.preventDefault();
    setDragging(false);
    const next = e.dataTransfer.files?.[0];
    if (next) pickFile(next);
  }

  return (
    <div className="photo-field">
      <span className="photo-label" id={`${id}-label`}>
        Profile photo{required ? '' : ' (optional)'}
      </span>
      <div
        className={`photo-drop${compact ? ' is-compact' : ''}${dragging ? ' is-drag' : ''}${error ? ' is-invalid' : ''}`}
        onDragEnter={(e) => { e.preventDefault(); setDragging(true); }}
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={(e) => { e.preventDefault(); setDragging(false); }}
        onDrop={onDrop}
      >
        <button
          type="button"
          className="photo-preview"
          onClick={() => inputRef.current?.click()}
          aria-labelledby={`${id}-label`}
        >
          {src ? <img src={src} alt="Profile photo preview" /> : <CameraIcon />}
        </button>
        <div className="photo-copy">
          {compact ? (
            fileName ? <em>{fileName}</em> : <span className="photo-hint">JPG, PNG or WEBP, up to 5 MB</span>
          ) : (
            <>
              <strong>{src ? 'Change photo' : 'Upload a profile photo'}</strong>
              <p>Drag an image here, or choose a JPG, PNG, or WEBP. Max 5 MB.{required ? ' Required.' : ''}</p>
              {fileName ? <em>{fileName}</em> : null}
            </>
          )}
          <div className="photo-actions">
            <button type="button" className="btn o" onClick={() => inputRef.current?.click()}>
              {compact ? (src ? 'Change' : 'Choose') : (src ? 'Choose another' : 'Choose photo')}
            </button>
            {file ? (
              <button type="button" className="btn o" onClick={() => onChange(null)}>
                Remove
              </button>
            ) : null}
          </div>
        </div>
        <input
          ref={inputRef}
          id={id}
          name="photo"
          className="photo-input"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(e) => {
            pickFile(e.target.files?.[0] || null);
            e.target.value = '';
          }}
        />
      </div>
      {error ? <p className="err">{error}</p> : null}
    </div>
  );
}
