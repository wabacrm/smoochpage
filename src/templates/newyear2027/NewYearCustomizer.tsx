import React from 'react';
import { ImagePlus, RotateCcw, X } from 'lucide-react';
import { DEFAULT_NEWYEAR_DATA, type NewYear2027Data } from './types';

interface Props {
  open: boolean;
  onClose: () => void;
  data: NewYear2027Data;
  onChange: (next: NewYear2027Data) => void;
  onResetAll: () => void;
  onCreateBuy?: () => void;
}

export const NewYearCustomizer: React.FC<Props> = ({ open, onClose, data, onChange, onResetAll, onCreateBuy }) => {
  if (!open) return null;

  const uploadPhoto = (idx: number, file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      const photos = [...data.photos];
      photos[idx] = { ...photos[idx], url: reader.result };
      onChange({ ...data, photos });
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="fixed inset-0 z-[95] flex justify-end bg-black/60 backdrop-blur-sm" onClick={onClose}>
      <div
        className="w-full max-w-[420px] h-full bg-[#FFF9F2] text-[#261233] shadow-2xl flex flex-col ny-scene-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="shrink-0 px-5 py-4 border-b border-[#F5D6E3] flex items-center justify-between">
          <div>
            <h2 className="text-[19px] font-bold">Customize New Year 2027</h2>
            <p className="text-[12px] text-[#644553]">Changes save automatically in your browser</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close customizer"
            className="h-9 w-9 rounded-full bg-white border border-[#F5D6E3] flex items-center justify-center cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-6 text-[14px]">
          {/* Names */}
          <div className="space-y-3">
            <h3 className="text-[12px] font-bold uppercase tracking-widest text-[#D40B52]">Names & Tagline</h3>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[12px] font-semibold mb-1">Recipient</label>
                <input
                  type="text"
                  maxLength={20}
                  value={data.recipientName}
                  onChange={(e) => onChange({ ...data, recipientName: e.target.value })}
                  className="w-full rounded-xl border border-[#F5D6E3] bg-white px-3 py-2 focus:border-[#D40B52] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold mb-1">Sender</label>
                <input
                  type="text"
                  maxLength={20}
                  value={data.senderName}
                  onChange={(e) => onChange({ ...data, senderName: e.target.value })}
                  className="w-full rounded-xl border border-[#F5D6E3] bg-white px-3 py-2 focus:border-[#D40B52] focus:outline-none"
                />
              </div>
            </div>
            <div>
              <label className="block text-[12px] font-semibold mb-1">Skyline Subtitle</label>
              <input
                type="text"
                maxLength={50}
                value={data.tagline}
                onChange={(e) => onChange({ ...data, tagline: e.target.value })}
                className="w-full rounded-xl border border-[#F5D6E3] bg-white px-3 py-2 focus:border-[#D40B52] focus:outline-none"
              />
            </div>
          </div>

          {/* Letter & Closing */}
          <div className="space-y-3">
            <h3 className="text-[12px] font-bold uppercase tracking-widest text-[#D40B52]">Letter & Closing</h3>
            <input
              type="text"
              value={data.letterTitle}
              onChange={(e) => onChange({ ...data, letterTitle: e.target.value })}
              className="w-full rounded-xl border border-[#F5D6E3] bg-white px-3 py-2 font-semibold focus:border-[#D40B52] focus:outline-none"
            />
            <textarea
              rows={5}
              value={data.letterBody}
              onChange={(e) => onChange({ ...data, letterBody: e.target.value })}
              className="w-full rounded-xl border border-[#F5D6E3] bg-white px-3 py-2 focus:border-[#D40B52] focus:outline-none"
            />
            <input
              type="text"
              value={data.closingNote}
              onChange={(e) => onChange({ ...data, closingNote: e.target.value })}
              className="w-full rounded-xl border border-[#F5D6E3] bg-white px-3 py-2 focus:border-[#D40B52] focus:outline-none"
            />
          </div>

          {/* Timeline Photos (12 months) */}
          <div className="space-y-3">
            <h3 className="text-[12px] font-bold uppercase tracking-widest text-[#D40B52]">
              Photos & Captions (Jan–Dec)
            </h3>
            <div className="space-y-2.5">
              {data.photos.map((p, idx) => (
                <div key={p.id} className="rounded-xl bg-white border border-[#F5D6E3] p-2.5 flex items-center gap-3">
                  <label className="relative h-14 w-14 rounded-lg overflow-hidden shrink-0 cursor-pointer group">
                    <img src={p.url} alt="" className="w-full h-full object-cover" />
                    <span className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white transition-opacity">
                      <ImagePlus className="h-4 w-4" />
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) uploadPhoto(idx, f);
                      }}
                    />
                  </label>
                  <div className="flex-1 space-y-1">
                    <div className="text-[11px] font-bold uppercase text-[#997785]">{p.month}</div>
                    <input
                      type="text"
                      value={p.title}
                      onChange={(e) => {
                        const photos = [...data.photos];
                        photos[idx] = { ...photos[idx], title: e.target.value };
                        onChange({ ...data, photos });
                      }}
                      className="w-full text-[13px] font-semibold border-b border-transparent focus:border-[#D40B52] focus:outline-none"
                    />
                    <input
                      type="text"
                      value={p.caption}
                      onChange={(e) => {
                        const photos = [...data.photos];
                        photos[idx] = { ...photos[idx], caption: e.target.value };
                        onChange({ ...data, photos });
                      }}
                      className="w-full text-[12px] text-[#644553] border-b border-transparent focus:border-[#D40B52] focus:outline-none"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="shrink-0 p-4 border-t border-[#F5D6E3] bg-white space-y-2.5">
          {onCreateBuy && (
            <button
              type="button"
              onClick={onCreateBuy}
              className="w-full rounded-full bg-gradient-to-r from-[#D40B52] to-[#FF4FA3] text-white py-3 font-bold text-[14.5px] shadow-[0_8px_20px_-6px_rgba(212,11,82,0.5)] cursor-pointer"
            >
              Make Yours &amp; Get Link · ₹99 →
            </button>
          )}
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                onChange(DEFAULT_NEWYEAR_DATA);
                onResetAll();
              }}
              className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#644553] hover:text-[#D40B52] cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Reset demo
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-full bg-[#261233] text-white px-5 py-2 text-[13.5px] font-semibold cursor-pointer"
            >
              Preview Changes
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
