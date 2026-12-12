import React, { useRef, useState } from 'react';
import {
  Calendar,
  ChevronDown,
  ChevronUp,
  Gift,
  Heart,
  ImagePlus,
  MessageCircleHeart,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
  Wand2,
} from 'lucide-react';
import type {
  CountdownItem,
  LanguageMode,
  LoveList,
  MemoryItem,
  PromiseItem,
  VirtualGiftItem,
  VirtualGiftType,
} from '../types/card';
import { compressImageToDataUrl } from '../utils/codec';
import { draftLovePoem } from '../utils/poemHelper';
import { sound } from '../utils/sound';
import { GIFT_META } from './Doodles';

interface CoupleStudioPanelProps {
  lang: LanguageMode;
  toName: string;
  fromName: string;
  occasion: string;
  setOccasion: (v: string) => void;
  togetherSince: string;
  setTogetherSince: (v: string) => void;
  countdowns: CountdownItem[];
  setCountdowns: React.Dispatch<React.SetStateAction<CountdownItem[]>>;
  memories: MemoryItem[];
  setMemories: React.Dispatch<React.SetStateAction<MemoryItem[]>>;
  photoBooth: boolean;
  setPhotoBooth: (v: boolean) => void;
  songUrl: string;
  setSongUrl: (v: string) => void;
  gifts: VirtualGiftItem[];
  setGifts: React.Dispatch<React.SetStateAction<VirtualGiftItem[]>>;
  proposalEnabled: boolean;
  setProposalEnabled: (v: boolean) => void;
  proposalMsg: string;
  setProposalMsg: (v: string) => void;
  loveList: LoveList;
  setLoveList: React.Dispatch<React.SetStateAction<LoveList>>;
  promises: PromiseItem[];
  setPromises: React.Dispatch<React.SetStateAction<PromiseItem[]>>;
  poem: string;
  setPoem: (v: string) => void;
  partnerPrompt: string;
  setPartnerPrompt: (v: string) => void;
  onClearAllData: () => void;
}

const OCCASIONS = ['Anniversary', 'Birthday', 'Miss You', 'Sorry', 'Proposal', 'Just Because'];

export const CoupleStudioPanel: React.FC<CoupleStudioPanelProps> = ({
  lang,
  toName,
  fromName,
  occasion,
  setOccasion,
  togetherSince,
  setTogetherSince,
  countdowns,
  setCountdowns,
  memories,
  setMemories,
  photoBooth,
  setPhotoBooth,
  songUrl,
  setSongUrl,
  gifts,
  setGifts,
  proposalEnabled,
  setProposalEnabled,
  proposalMsg,
  setProposalMsg,
  loveList,
  setLoveList,
  promises,
  setPromises,
  poem,
  setPoem,
  partnerPrompt,
  setPartnerPrompt,
  onClearAllData,
}) => {
  const [open, setOpen] = useState(false);
  const [cdLabel, setCdLabel] = useState('');
  const [cdDate, setCdDate] = useState('');
  const [memCaption, setMemCaption] = useState('');
  const [giftType, setGiftType] = useState<VirtualGiftType>('rose');
  const [giftNote, setGiftNote] = useState('');
  const [traitInput, setTraitInput] = useState('');
  const [outfitInput, setOutfitInput] = useState('');
  const [habitInput, setHabitInput] = useState('');
  const [promiseText, setPromiseText] = useState('');
  const [promiseDate, setPromiseDate] = useState('');
  const [poemKeywords, setPoemKeywords] = useState('');

  const memFileRef = useRef<HTMLInputElement | null>(null);

  const handleAddMemoryPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const img = await compressImageToDataUrl(file, 160, 0.5);
      setMemories((prev) => [
        ...prev.slice(0, 3),
        { img, caption: memCaption.trim() || (lang === 'hinglish' ? 'Humari pyari yaad ✨' : 'Favorite memory ✨') },
      ]);
      setMemCaption('');
      sound.playFlip();
    } catch {
      // ignore invalid file
    }
  };

  return (
    <div className="adv-box couple-studio-box">
      <button
        type="button"
        className="adv-toggle"
        onClick={() => {
          sound.playTap();
          setOpen((v) => !v);
        }}
      >
        <span className="adv-toggle-left">
          <Heart size={15} />
          <span>
            {lang === 'hinglish'
              ? 'Couple Keepsake Builder (Timer, Gifts, Poem, Promises)'
              : 'Couple Keepsake Builder (Timer, Gifts, Poem, Promises)'}
          </span>
        </span>
        {open ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
      </button>

      {open && (
        <div className="adv-body couple-body">
          {/* 11. Occasion Tag */}
          <div className="adv-row">
            <div className="adv-lbl">
              <Sparkles size={14} />
              <span>{lang === 'hinglish' ? 'Occasion Badge' : 'Occasion Badge'}</span>
            </div>
            <div className="cat-pills">
              {OCCASIONS.map((oc) => (
                <button
                  key={oc}
                  type="button"
                  className={`cat-pill ${occasion === oc ? 'active' : ''}`}
                  onClick={() => setOccasion(oc)}
                >
                  {oc}
                </button>
              ))}
            </div>
          </div>

          {/* 2. Days Together & Countdowns */}
          <div className="adv-row">
            <div className="adv-lbl">
              <Calendar size={14} />
              <span>{lang === 'hinglish' ? 'Days Together & Countdowns' : 'Days Together & Countdowns'}</span>
            </div>
            <label className="small-sub-lbl">
              {lang === 'hinglish' ? 'Saath kab se ho? (Start Date)' : 'Together since (Start Date)'}
            </label>
            <input
              type="date"
              className="date-input"
              value={togetherSince}
              onChange={(e) => setTogetherSince(e.target.value)}
            />
            <div className="inline-add-row">
              <input
                type="text"
                placeholder={lang === 'hinglish' ? 'Special day (e.g. Next Meet)' : 'Event (e.g. Next Meeting)'}
                value={cdLabel}
                onChange={(e) => setCdLabel(e.target.value)}
              />
              <input
                type="date"
                className="date-input"
                value={cdDate}
                onChange={(e) => setCdDate(e.target.value)}
              />
              <button
                type="button"
                className="mini-add-btn"
                onClick={() => {
                  if (!cdLabel.trim() || !cdDate) return;
                  setCountdowns((p) => [...p.slice(0, 3), { label: cdLabel.trim(), date: cdDate }]);
                  setCdLabel('');
                  setCdDate('');
                  sound.playTap();
                }}
              >
                <Plus size={14} />
              </button>
            </div>
            {countdowns.length > 0 && (
              <div className="tag-list">
                {countdowns.map((c, idx) => (
                  <span key={idx} className="tag-pill">
                    📅 {c.label} ({c.date})
                    <button
                      type="button"
                      onClick={() => setCountdowns((p) => p.filter((_, i) => i !== idx))}
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* 3. Favorite Memories */}
          <div className="adv-row">
            <div className="adv-lbl">
              <ImagePlus size={14} />
              <span>{lang === 'hinglish' ? 'Favorite Memories (Photos + Captions)' : 'Favorite Memories (Photos + Captions)'}</span>
            </div>
            <input
              ref={memFileRef}
              type="file"
              accept="image/*"
              hidden
              onChange={handleAddMemoryPhoto}
            />
            <div className="inline-add-row">
              <input
                type="text"
                placeholder={lang === 'hinglish' ? 'Photo ka caption likho...' : 'Short photo caption...'}
                value={memCaption}
                onChange={(e) => setMemCaption(e.target.value)}
              />
              <button
                type="button"
                className="mini-add-btn wide"
                onClick={() => memFileRef.current?.click()}
              >
                + Photo
              </button>
            </div>
            {memories.length > 0 && (
              <>
                <div className="inline-row">
                  <span className="small-sub-lbl">📸 Render as 4-Frame Photo Booth Strip</span>
                  <button
                    type="button"
                    className={`mini-switch ${photoBooth ? 'on' : ''}`}
                    onClick={() => setPhotoBooth(!photoBooth)}
                  >
                    {photoBooth ? 'ON' : 'OFF'}
                  </button>
                </div>
                <div className="mem-preview-strip">
                  {memories.map((m, idx) => (
                    <div key={idx} className="mem-mini-card">
                      <img src={m.img} alt={m.caption} />
                      <span>{m.caption}</span>
                      <button
                        type="button"
                        className="mem-del"
                        onClick={() => setMemories((p) => p.filter((_, i) => i !== idx))}
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>

          {/* Dedicated Song Link */}
          <div className="adv-row">
            <div className="adv-lbl">
              <span>🎵 {lang === 'hinglish' ? 'Our Song Link (Spotify / YouTube)' : 'Our Song Link (Spotify / YouTube)'}</span>
            </div>
            <input
              type="url"
              placeholder="https://open.spotify.com/track/..."
              value={songUrl}
              onChange={(e) => setSongUrl(e.target.value)}
            />
          </div>

          {/* 4. Virtual Gifts */}
          <div className="adv-row">
            <div className="adv-lbl">
              <Gift size={14} />
              <span>{lang === 'hinglish' ? 'Virtual Gifts (Rose, Mithai, Diya, Teddy)' : 'Virtual Gifts'}</span>
            </div>
            <div className="gift-picker-pills">
              {(Object.keys(GIFT_META) as VirtualGiftType[]).map((gt) => (
                <button
                  key={gt}
                  type="button"
                  className={`cat-pill ${giftType === gt ? 'active' : ''}`}
                  onClick={() => setGiftType(gt)}
                >
                  {GIFT_META[gt].emoji} {GIFT_META[gt].label}
                </button>
              ))}
            </div>
            <div className="inline-add-row">
              <input
                type="text"
                placeholder={lang === 'hinglish' ? 'Gift ke saath chhota message...' : 'Note with this gift...'}
                value={giftNote}
                onChange={(e) => setGiftNote(e.target.value)}
              />
              <button
                type="button"
                className="mini-add-btn"
                onClick={() => {
                  setGifts((p) => [
                    ...p.slice(0, 5),
                    { type: giftType, note: giftNote.trim() || 'Dil se tumhare liye ✨' },
                  ]);
                  setGiftNote('');
                  sound.playFlip();
                }}
              >
                <Plus size={14} />
              </button>
            </div>
            {gifts.length > 0 && (
              <div className="tag-list">
                {gifts.map((g, idx) => (
                  <span key={idx} className="tag-pill">
                    {GIFT_META[g.type].emoji} {GIFT_META[g.type].label}
                    <button type="button" onClick={() => setGifts((p) => p.filter((_, i) => i !== idx))}>
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* 5. Proposal Section */}
          <div className="adv-row">
            <div className="inline-row">
              <div className="adv-lbl">
                <span>💐 {lang === 'hinglish' ? 'Proposal Cartoon Section' : 'Proposal Cartoon Section'}</span>
              </div>
              <button
                type="button"
                className={`mini-switch ${proposalEnabled ? 'on' : ''}`}
                onClick={() => setProposalEnabled(!proposalEnabled)}
              >
                {proposalEnabled ? 'ON' : 'OFF'}
              </button>
            </div>
            {proposalEnabled && (
              <input
                type="text"
                placeholder={
                  lang === 'hinglish'
                    ? 'Kya hamesha mera haath thamogi? 💍'
                    : 'Will you be mine forever? 💍'
                }
                value={proposalMsg}
                onChange={(e) => setProposalMsg(e.target.value)}
              />
            )}
          </div>

          {/* 6. Things I Love About You */}
          <div className="adv-row">
            <div className="adv-lbl">
              <Heart size={14} />
              <span>{lang === 'hinglish' ? 'Things I Love About You' : 'Things I Love About You'}</span>
            </div>
            <div className="inline-add-row">
              <input
                type="text"
                placeholder={lang === 'hinglish' ? 'e.g. Tumhari smile, tumhare jhumke...' : 'e.g. Your smile, your jhumkas...'}
                value={traitInput}
                onChange={(e) => setTraitInput(e.target.value)}
              />
              <button
                type="button"
                className="mini-add-btn"
                onClick={() => {
                  if (!traitInput.trim()) return;
                  setLoveList((p) => ({ ...p, traits: [...p.traits, traitInput.trim()] }));
                  setTraitInput('');
                }}
              >
                <Plus size={14} />
              </button>
            </div>
            <div className="inline-add-row">
              <input
                type="text"
                placeholder={lang === 'hinglish' ? 'Fav outfit (e.g. Saree, Kurti)' : 'Fav outfit (e.g. Saree, Hoodie)'}
                value={outfitInput}
                onChange={(e) => setOutfitInput(e.target.value)}
              />
              <button
                type="button"
                className="mini-add-btn"
                onClick={() => {
                  if (!outfitInput.trim()) return;
                  setLoveList((p) => ({ ...p, outfits: [...p.outfits, outfitInput.trim()] }));
                  setOutfitInput('');
                }}
              >
                <Plus size={14} />
              </button>
            </div>
            <div className="inline-add-row">
              <input
                type="text"
                placeholder={lang === 'hinglish' ? 'Cute habit (e.g. Nose scrunch)' : 'Cute habit (e.g. Sleepy voice)'}
                value={habitInput}
                onChange={(e) => setHabitInput(e.target.value)}
              />
              <button
                type="button"
                className="mini-add-btn"
                onClick={() => {
                  if (!habitInput.trim()) return;
                  setLoveList((p) => ({ ...p, habits: [...p.habits, habitInput.trim()] }));
                  setHabitInput('');
                }}
              >
                <Plus size={14} />
              </button>
            </div>
            {(loveList.traits.length > 0 || loveList.outfits.length > 0 || loveList.habits.length > 0) && (
              <div className="tag-list">
                {loveList.traits.map((t, i) => (
                  <span key={`t-${i}`} className="tag-pill">
                    💖 {t}
                  </span>
                ))}
                {loveList.outfits.map((o, i) => (
                  <span key={`o-${i}`} className="tag-pill">
                    👗 {o}
                  </span>
                ))}
                {loveList.habits.map((h, i) => (
                  <span key={`h-${i}`} className="tag-pill">
                    ✨ {h}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* 7. Promises with Countdowns */}
          <div className="adv-row">
            <div className="adv-lbl">
              <span>🤞 {lang === 'hinglish' ? 'Promises with Countdowns' : 'Promises with Countdowns'}</span>
            </div>
            <div className="inline-add-row">
              <input
                type="text"
                placeholder={lang === 'hinglish' ? "e.g. I'll marry you in 3 years" : "e.g. I'll marry you in 3 years"}
                value={promiseText}
                onChange={(e) => setPromiseText(e.target.value)}
              />
              <input
                type="date"
                className="date-input"
                value={promiseDate}
                onChange={(e) => setPromiseDate(e.target.value)}
              />
              <button
                type="button"
                className="mini-add-btn"
                onClick={() => {
                  if (!promiseText.trim()) return;
                  setPromises((p) => [
                    ...p.slice(0, 4),
                    { text: promiseText.trim(), targetDate: promiseDate || undefined },
                  ]);
                  setPromiseText('');
                  setPromiseDate('');
                  sound.playTap();
                }}
              >
                <Plus size={14} />
              </button>
            </div>
            {promises.length > 0 && (
              <div className="tag-list">
                {promises.map((pm, idx) => (
                  <span key={idx} className="tag-pill">
                    🤞 {pm.text} {pm.targetDate ? `(${pm.targetDate})` : ''}
                    <button type="button" onClick={() => setPromises((p) => p.filter((_, i) => i !== idx))}>
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* 8. Love Poem + AI Helper */}
          <div className="adv-row">
            <div className="adv-lbl">
              <Wand2 size={14} />
              <span>{lang === 'hinglish' ? 'Love Poem + AI Helper' : 'Love Poem + AI Helper'}</span>
            </div>
            <div className="inline-add-row">
              <input
                type="text"
                placeholder={lang === 'hinglish' ? 'Keywords: chaand, chai, smile' : 'Keywords: moon, rain, smile'}
                value={poemKeywords}
                onChange={(e) => setPoemKeywords(e.target.value)}
              />
              <button
                type="button"
                className="mini-add-btn wide"
                onClick={() => {
                  sound.playFlip();
                  setPoem(draftLovePoem(poemKeywords, toName, fromName, lang));
                }}
              >
                ✨ Draft
              </button>
            </div>
            <textarea
              rows={3}
              placeholder={lang === 'hinglish' ? 'Apni poem likho ya Draft dabao...' : 'Write a poem or click Draft...'}
              value={poem}
              onChange={(e) => setPoem(e.target.value)}
            />
          </div>

          {/* 9. Partner's Side Prompt */}
          <div className="adv-row">
            <div className="adv-lbl">
              <MessageCircleHeart size={14} />
              <span>{lang === 'hinglish' ? 'Partner ke liye Private Question' : "Partner's Side Prompt"}</span>
            </div>
            <input
              type="text"
              placeholder="How can I be better for you?"
              value={partnerPrompt}
              onChange={(e) => setPartnerPrompt(e.target.value)}
            />
          </div>

          {/* 10. Privacy & Delete All */}
          <div className="privacy-shield-box">
            <div className="privacy-head">
              <ShieldCheck size={16} />
              <strong>{lang === 'hinglish' ? '100% Private Couple Space' : '100% Private Couple Space'}</strong>
            </div>
            <p>
              {lang === 'hinglish'
                ? 'Photos aur messages sirf aapke private link mein rehte hain. Google se hidden (noindex), PIN lock support, aur kabhi bhi delete kar sakte ho.'
                : 'Photos & messages live only inside your private link. Hidden from Google (noindex), optional PIN lock, and deletable anytime.'}
            </p>
            <button
              type="button"
              className="btn-danger-ghost"
              onClick={onClearAllData}
            >
              <Trash2 size={13} />
              <span>{lang === 'hinglish' ? 'Delete All Saved Data' : 'Delete All Saved Data'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
