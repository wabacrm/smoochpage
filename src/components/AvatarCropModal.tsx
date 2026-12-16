import React, { useEffect, useRef, useState } from 'react';
import { X, ZoomIn } from 'lucide-react';

interface AvatarCropModalProps {
  file: File | null;
  uploading?: boolean;
  onCancel: () => void;
  onConfirm: (croppedBlob: Blob) => Promise<void> | void;
}

const CROP_VIEW_SIZE = 240;
const OUTPUT_SIZE = 512;

/**
 * Interactive circular avatar cropper: drag/touch to pan, slider to zoom,
 * and exports a 512x512 square image matching the circular preview.
 */
export const AvatarCropModal: React.FC<AvatarCropModalProps> = ({
  file,
  uploading = false,
  onCancel,
  onConfirm,
}) => {
  const [imgSrc, setImgSrc] = useState<string | null>(null);
  const [natural, setNatural] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{ active: boolean; startX: number; startY: number; origX: number; origY: number }>({
    active: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    if (!file) {
      setImgSrc(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setImgSrc(url);
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [file]);

  if (!file || !imgSrc) return null;

  const baseScale =
    natural.w > 0 && natural.h > 0
      ? Math.max(CROP_VIEW_SIZE / natural.w, CROP_VIEW_SIZE / natural.h)
      : 1;
  const totalScale = baseScale * zoom;
  const drawW = natural.w * totalScale;
  const drawH = natural.h * totalScale;
  const maxOffsetX = Math.max(0, (drawW - CROP_VIEW_SIZE) / 2);
  const maxOffsetY = Math.max(0, (drawH - CROP_VIEW_SIZE) / 2);

  const clampOffset = (nx: number, ny: number) => ({
    x: Math.max(-maxOffsetX, Math.min(maxOffsetX, nx)),
    y: Math.max(-maxOffsetY, Math.min(maxOffsetY, ny)),
  });

  const handleConfirm = async () => {
    const imgEl = imgRef.current;
    if (!imgEl || !natural.w || !natural.h) return;

    const canvas = document.createElement('canvas');
    canvas.width = OUTPUT_SIZE;
    canvas.height = OUTPUT_SIZE;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const ratio = OUTPUT_SIZE / CROP_VIEW_SIZE;
    const outW = drawW * ratio;
    const outH = drawH * ratio;
    const outX = (OUTPUT_SIZE - outW) / 2 + offset.x * ratio;
    const outY = (OUTPUT_SIZE - outH) / 2 + offset.y * ratio;

    ctx.clearRect(0, 0, OUTPUT_SIZE, OUTPUT_SIZE);
    ctx.drawImage(imgEl, outX, outY, outW, outH);

    const blob: Blob | null = await new Promise((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/webp', 0.9)
    );
    if (blob) {
      await onConfirm(blob);
    } else {
      const pngBlob: Blob | null = await new Promise((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/png')
      );
      if (pngBlob) await onConfirm(pngBlob);
    }
  };

  return (
    <div className="m-auth-backdrop" onClick={() => !uploading && onCancel()}>
      <div
        className="m-auth-card"
        style={{ maxWidth: 360, padding: '22px 20px', textAlign: 'center' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="m-auth-head" style={{ marginBottom: 14 }}>
          <button
            type="button"
            className="m-auth-close"
            aria-label="Cancel crop"
            disabled={uploading}
            onClick={onCancel}
          >
            <X size={16} />
          </button>
          <h2 style={{ fontSize: 18, margin: 0 }}>Adjust profile photo</h2>
          <p style={{ margin: '4px 0 0', fontSize: 12.5 }}>Drag to position &amp; zoom inside the circle</p>
        </div>

        <div
          className="m-crop-stage"
          onPointerDown={(e) => {
            (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
            dragRef.current = {
              active: true,
              startX: e.clientX,
              startY: e.clientY,
              origX: offset.x,
              origY: offset.y,
            };
          }}
          onPointerMove={(e) => {
            if (!dragRef.current.active) return;
            const dx = e.clientX - dragRef.current.startX;
            const dy = e.clientY - dragRef.current.startY;
            setOffset(clampOffset(dragRef.current.origX + dx, dragRef.current.origY + dy));
          }}
          onPointerUp={() => {
            dragRef.current.active = false;
          }}
          onPointerCancel={() => {
            dragRef.current.active = false;
          }}
        >
          <img
            ref={imgRef}
            src={imgSrc}
            alt="Crop preview"
            draggable={false}
            onLoad={(e) => {
              const el = e.currentTarget;
              setNatural({ w: el.naturalWidth, h: el.naturalHeight });
            }}
            style={{
              width: drawW || CROP_VIEW_SIZE,
              height: drawH || CROP_VIEW_SIZE,
              transform: `translate(${offset.x}px, ${offset.y}px)`,
              maxWidth: 'none',
              userSelect: 'none',
              pointerEvents: 'none',
            }}
          />
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '14px 0 18px' }}>
          <ZoomIn size={16} color="#6B555D" />
          <input
            type="range"
            min={1}
            max={3}
            step={0.05}
            value={zoom}
            aria-label="Zoom"
            style={{ flex: 1, accentColor: '#C8385A' }}
            onChange={(e) => {
              const nextZoom = Number(e.target.value);
              setZoom(nextZoom);
              const nextScale = baseScale * nextZoom;
              const nextMaxX = Math.max(0, (natural.w * nextScale - CROP_VIEW_SIZE) / 2);
              const nextMaxY = Math.max(0, (natural.h * nextScale - CROP_VIEW_SIZE) / 2);
              setOffset((prev) => ({
                x: Math.max(-nextMaxX, Math.min(nextMaxX, prev.x)),
                y: Math.max(-nextMaxY, Math.min(nextMaxY, prev.y)),
              }));
            }}
          />
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          <button
            type="button"
            className="m-outline-pill"
            style={{ flex: 1, height: 42, justifyContent: 'center' }}
            disabled={uploading}
            onClick={onCancel}
          >
            Cancel
          </button>
          <button
            type="button"
            className="m-crimson-btn"
            style={{ flex: 1.4, height: 42 }}
            disabled={uploading || natural.w === 0}
            onClick={() => void handleConfirm()}
          >
            {uploading ? 'Uploading…' : 'Crop & Upload'}
          </button>
        </div>
      </div>
    </div>
  );
};
