import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { authHeader, getAccessToken } from '../api';

/**
 * One image-upload control shared by the account, staff and service editors.
 *
 * A photo is checked before it is sent: videos are refused outright, the
 * file's leading bytes must carry a real raster-image signature (so a
 * renamed executable is refused), and the file must be at most 10MB. Any
 * raster format the browser can pick is accepted — JPG, PNG, WebP, AVIF,
 * GIF or TIFF — and the server's shared pipeline compresses/re-encodes it
 * (WebP/AVIF/GIF/TIFF become JPEG; PNG stays PNG). The chosen image is
 * previewed as a thumbnail, uploaded as a raw body with `XMLHttpRequest` so
 * `upload.onprogress` can drive a progress bar, and the URL returned by the
 * server is shown once the upload lands.
 */

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

/** Raster image types the picker accepts (videos and SVG are refused). */
export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif', 'image/tiff'];
export const IMAGE_ACCEPT = '.jpg,.jpeg,.png,.webp,.avif,.gif,.tif,.tiff,image/jpeg,image/png,image/webp,image/avif,image/gif,image/tiff';
const IMAGE_TYPE_MESSAGE = 'Upload an image file (JPG, PNG, WebP, AVIF, GIF or TIFF). Videos are not allowed.';
const IMAGE_SIZE_MESSAGE = 'Image is too large. Use a file of 10MB or less.';

type SniffedImageType = (typeof ALLOWED_IMAGE_TYPES)[number];

/**
 * Identify a raster image from its leading bytes: PNG, JPEG, GIF and TIFF by
 * their signatures, WebP by its RIFF form type, and AVIF by its ISO-BMFF
 * major brand. Returns null for anything else (including MP4-style videos,
 * whose ftyp brand is never avif/avis).
 */
function sniffImageType(bytes: Uint8Array): SniffedImageType | null {
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47
    && bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a) return 'image/png';
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  const ascii = (from: number, to: number) => String.fromCharCode(...bytes.subarray(from, to));
  if (bytes.length >= 4 && ascii(0, 4) === 'GIF8') return 'image/gif';
  if (bytes.length >= 4 && ((bytes[0] === 0x49 && bytes[1] === 0x49 && bytes[2] === 0x2a && bytes[3] === 0x00)
    || (bytes[0] === 0x4d && bytes[1] === 0x4d && bytes[2] === 0x00 && bytes[3] === 0x2a))) return 'image/tiff';
  if (bytes.length >= 12 && ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return 'image/webp';
  if (bytes.length >= 12 && ascii(4, 8) === 'ftyp') {
    const brand = ascii(8, 12);
    if (brand === 'avif' || brand === 'avis') return 'image/avif';
  }
  return null;
}

async function readMagicBytes(file: File, length = 12): Promise<Uint8Array> {
  const slice = file.slice(0, length);
  const buffer = await slice.arrayBuffer();
  return new Uint8Array(buffer);
}

/**
 * Check an image file the way the server will.
 *
 * Videos and SVGs are refused by their declared type; the byte signature
 * must then name a supported raster image, and when the browser declared a
 * type it must agree with the signature, so neither a renamed file nor a
 * mislabelled one slips through. A missing declared type is fine — the
 * signature alone decides, exactly as it does on the server.
 */
export async function checkImageFile(file: File): Promise<string | null> {
  if (file.type.startsWith('video/')) return 'Videos are not allowed. Upload an image file (JPG, PNG, WebP, AVIF, GIF or TIFF).';
  if (file.type === 'image/svg+xml') return 'SVG files are not allowed. Convert the image to JPG, PNG or WebP first.';
  if (file.size > MAX_IMAGE_BYTES) return IMAGE_SIZE_MESSAGE;
  let signature: SniffedImageType | null = null;
  try {
    signature = sniffImageType(await readMagicBytes(file));
  } catch {
    return 'The file could not be read. Choose the image again.';
  }
  if (!signature) return 'That file is not a supported image (JPG, PNG, WebP, AVIF, GIF or TIFF).';
  if (file.type && !ALLOWED_IMAGE_TYPES.includes(file.type)) return IMAGE_TYPE_MESSAGE;
  if (file.type && signature !== file.type) return 'The file contents do not match its extension. Choose a genuine image file.';
  return null;
}

/**
 * Upload one image file as a raw body to `endpoint` and resolve with the
 * parsed JSON payload. Rejects with the server's message on failure. Used
 * for sequential multi-photo uploads (service galleries, review photos),
 * where the single-file field's progress bar does not apply.
 */
export function uploadImageFile(
  endpoint: string,
  file: File,
  onProgress?: (percent: number) => void,
): Promise<any> {
  const token = getAccessToken();
  return new Promise<any>((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open('POST', endpoint);
    // The server decides the format from the bytes, so send the file's own
    // type when it has one and a neutral binary type when it does not.
    request.setRequestHeader('Content-Type', file.type || 'application/octet-stream');
    if (token) request.setRequestHeader('Authorization', authHeader(token).Authorization);
    request.upload.onprogress = (event) => {
      if (!event.lengthComputable || !onProgress) return;
      onProgress(Math.round((event.loaded / event.total) * 100));
    };
    request.onload = () => {
      let payload: any = null;
      try {
        payload = JSON.parse(request.responseText);
      } catch {
        payload = null;
      }
      if (request.status >= 200 && request.status < 300) {
        resolve(payload);
        return;
      }
      reject(new Error(payload?.error?.message ?? payload?.message ?? 'The image could not be uploaded.'));
    };
    request.onerror = () => {
      reject(new Error('The image could not be uploaded. Check the backend connection.'));
    };
    request.send(file);
  });
}

export interface ImageUploadHandle {
  /** Whether a new image is waiting to be uploaded. */
  hasPendingFile(): boolean;
  /**
   * Upload the pending image to `endpoint` as a raw image body.
   * Resolves to the URL the server returned (or the current URL when no new
   * image is pending); rejects with a message when the upload fails.
   */
  upload(endpoint: string): Promise<string | null>;
}

type ImageUploadFieldProps = {
  label: string;
  /** The image already stored for this record, shown until a new one is chosen. */
  initialUrl?: string | null;
  idPrefix: string;
  disabled?: boolean;
};

/**
 * A labelled image picker: preview thumbnail, validation, and an upload with
 * a progress bar. The upload itself is started by the owning form through the
 * imperative handle, because the endpoint is only known once the record the
 * photo belongs to exists.
 */
export const ImageUploadField = forwardRef<ImageUploadHandle, ImageUploadFieldProps>(function ImageUploadField(
  { label, initialUrl = null, idPrefix, disabled = false },
  ref,
) {
  const [preview, setPreview] = useState<string>(initialUrl ?? '');
  const [fileHint, setFileHint] = useState('');
  const [dragActive, setDragActive] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [uploadedUrl, setUploadedUrl] = useState<string | null>(null);
  const fileRef = useRef<File | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const previewRef = useRef<string | null>(null);

  useEffect(() => {
    return () => {
      // The preview is an object URL owned by this control.
      if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    };
  }, []);

  useEffect(() => {
    // The URL can arrive after mount (settings load async). Follow it unless
    // the user has staged a local file in the control.
    if (fileRef.current === null && previewRef.current === null) {
      setPreview(initialUrl ?? '');
    }
  }, [initialUrl]);

  function acceptFile(file: File | null) {
    if (!file) return;
    void checkImageFile(file).then((message) => {
      if (message) {
        setFileHint(message);
        fileRef.current = null;
        return;
      }
      if (previewRef.current) URL.revokeObjectURL(previewRef.current);
      const objectUrl = URL.createObjectURL(file);
      previewRef.current = objectUrl;
      fileRef.current = file;
      setPreview(objectUrl);
      setUploadedUrl(null);
      setProgress(null);
      setFileHint('');
    });
  }

  function removeImage() {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    previewRef.current = null;
    fileRef.current = null;
    setPreview(initialUrl ?? '');
    setUploadedUrl(null);
    setProgress(null);
    setFileHint('');
    if (inputRef.current) inputRef.current.value = '';
  }

  useImperativeHandle(ref, () => ({
    hasPendingFile() {
      return fileRef.current !== null;
    },
    upload(endpoint: string) {
      const file = fileRef.current;
      if (!file) return Promise.resolve(uploadedUrl ?? initialUrl ?? null);
      return uploadImageFile(endpoint, file, setProgress)
        .then((payload) => {
          const url = String(
            payload?.data?.photoUrl ?? payload?.data?.imageUrl ?? payload?.data?.url
            // The payment settings endpoint answers with a settings record.
            ?? payload?.data?.settings?.gcashQrUrl ?? '',
          );
          fileRef.current = null;
          setUploadedUrl(url || null);
          setProgress(null);
          return url || null;
        })
        .catch((error) => {
          setProgress(null);
          throw error;
        });
    },
  }));

  return (
    <div className="service-upload-field">
      <span className="field-label">{label}</span>
      <div
        className={`service-upload-dropzone${preview ? ' filled' : ''}${dragActive ? ' drag-active' : ''}`}
        onClick={() => !disabled && inputRef.current?.click()}
        onDragOver={(event) => { event.preventDefault(); setDragActive(true); }}
        onDragLeave={(event) => { event.preventDefault(); setDragActive(false); }}
        onDrop={(event) => {
          event.preventDefault();
          setDragActive(false);
          if (!disabled) acceptFile(event.dataTransfer.files?.[0] ?? null);
        }}
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-label={label}
        onKeyDown={(event) => {
          if (disabled) return;
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            inputRef.current?.click();
          }
        }}
      >
        <input
          ref={inputRef}
          id={`${idPrefix}-file`}
          className="service-upload-input"
          type="file"
          accept={IMAGE_ACCEPT}
          disabled={disabled}
          aria-label={`${label} file`}
          onChange={(event) => acceptFile(event.target.files?.[0] ?? null)}
        />
        {preview ? (
          <img src={preview} alt={`${label} preview`} className="service-image-preview" />
        ) : (
          <div className="service-upload-placeholder">
            <span className="upload-icon" aria-hidden="true">⇪</span>
            <span>Drag and drop an image (JPG, PNG, WebP, AVIF, GIF or TIFF — no videos) here or click to browse (max 10MB)</span>
          </div>
        )}
        {fileHint && <p className="file-hint-warning" role="alert">{fileHint}</p>}
      </div>
      {progress !== null && (
        <div className="upload-progress" role="status" aria-live="polite">
          <div className="upload-progress-track" aria-hidden="true">
            <div className="upload-progress-bar" style={{ width: `${progress}%` }} />
          </div>
          <span className="upload-progress-text">Uploading… {progress}%</span>
        </div>
      )}
      {uploadedUrl && <small className="upload-url">Uploaded: {uploadedUrl}</small>}
      {preview && (
        <div className="service-upload-actions">
          <button type="button" className="secondary-action" disabled={disabled} onClick={() => inputRef.current?.click()}>Replace Photo</button>
          <button type="button" className="link-button danger-link" disabled={disabled} onClick={removeImage}>Remove Photo</button>
        </div>
      )}
    </div>
  );
});
