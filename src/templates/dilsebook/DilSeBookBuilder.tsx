import { DevicePreview } from '../../components/DevicePreview';
import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ProUpgradeModal } from '../../components/ProUpgradeModal';
import { apiRequest } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { MohitAuthModal } from '../../mohit/components/MohitAuthModal';
import { templatePath } from '../../routes';
import type { CardPayload } from '../../types/card';
import { compressImageToDataUrl, generateShortId, saveCardAndBuildShareUrl } from '../../utils/codec';
import { canPublishTemplate, refreshUserEntitlements, useEntitlements } from '../../utils/payment';
import type { TemplateBuilderProps } from '../types';
import { DilSeBookExperience } from './DilSeBookExperience';
import {
  DILSEBOOK_DEFAULT_DATA,
  DILSEBOOK_THEME_TOKENS,
  type DilSeBookData,
  type DilSeBookMusicTrack,
  type DilSeBookTheme,
} from './manifest';
import './dilsebook.css';

export const DilSeBookBuilder: React.FC<TemplateBuilderProps> = ({
  manifest,
  productSlug,
  priceInr,
}) => {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const entitlements = useEntitlements();
  const editCardId = searchParams.get('edit');

  const [recipientName, setRecipientName] = useState(DILSEBOOK_DEFAULT_DATA.recipientName);
  const [senderName, setSenderName] = useState(DILSEBOOK_DEFAULT_DATA.senderName);
  const [theme, setTheme] = useState<DilSeBookTheme>(DILSEBOOK_DEFAULT_DATA.theme);
  const [originCity, setOriginCity] = useState(DILSEBOOK_DEFAULT_DATA.originCity);
  const [headline, setHeadline] = useState(DILSEBOOK_DEFAULT_DATA.headline);
  const [songsText, setSongsText] = useState(DILSEBOOK_DEFAULT_DATA.songs.join('\n'));
  const [chatsText, setChatsText] = useState(DILSEBOOK_DEFAULT_DATA.chats.join('\n'));
  const [dedicationNote, setDedicationNote] = useState(DILSEBOOK_DEFAULT_DATA.dedicationNote);
  const [musicTrack, setMusicTrack] = useState<DilSeBookMusicTrack>(
    DILSEBOOK_DEFAULT_DATA.musicTrack
  );
  const [passcode, setPasscode] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [processingPhotos, setProcessingPhotos] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [publishedUrl, setPublishedUrl] = useState<string | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [showUpgrade, setShowUpgrade] = useState(false);
  const [showMobilePreview, setShowMobilePreview] = useState(false);

  useEffect(() => {
    if (!editCardId) return;
    let cancelled = false;
    apiRequest<{ ok?: boolean; card?: CardPayload }>(
      `/api/card.php?id=${encodeURIComponent(editCardId)}`,
      { auth: true }
    )
      .then((res) => {
        if (cancelled || !res.card?.dilsebook) return;
        const d = res.card.dilsebook;
        setPhotos(d.photos ?? []);
        setRecipientName(res.card.t || DILSEBOOK_DEFAULT_DATA.recipientName);
        setSenderName(res.card.f || DILSEBOOK_DEFAULT_DATA.senderName);
        setTheme(d.theme || 'crimson');
        setOriginCity(d.originCity || DILSEBOOK_DEFAULT_DATA.originCity);
        setHeadline(d.headline || DILSEBOOK_DEFAULT_DATA.headline);
        if (Array.isArray(d.songs) && d.songs.length > 0) setSongsText(d.songs.join('\n'));
        if (Array.isArray(d.chats) && d.chats.length > 0) setChatsText(d.chats.join('\n'));
        setDedicationNote(d.dedicationNote || DILSEBOOK_DEFAULT_DATA.dedicationNote);
        setMusicTrack(d.musicTrack || 'vintage-vinyl');
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [editCardId]);

  const canPublish = canPublishTemplate(entitlements, productSlug, manifest.templateKey, priceInr);

  const parsedSongs = songsText
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 5);

  const parsedChats = chatsText
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 5);

  const currentData: DilSeBookData = {
    photos,
    recipientName: recipientName.trim() || 'Aanya',
    senderName: senderName.trim() || 'Kabir',
    theme,
    originCity: originCity.trim() || 'Jaipur',
    headline: headline.trim() || DILSEBOOK_DEFAULT_DATA.headline,
    songs: parsedSongs.length > 0 ? parsedSongs : DILSEBOOK_DEFAULT_DATA.songs,
    chats: parsedChats.length > 0 ? parsedChats : DILSEBOOK_DEFAULT_DATA.chats,
    dedicationNote: dedicationNote.trim() || DILSEBOOK_DEFAULT_DATA.dedicationNote,
    musicTrack,
  };

  const handlePublish = async () => {
    if (processingPhotos) return;
    setStatusMsg(null);
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    if (!canPublish) {
      setShowUpgrade(true);
      return;
    }
    setSaving(true);
    try {
      const payload: CardPayload = {
        k: 'dilsebook',
        t: currentData.recipientName,
        f: currentData.senderName,
        m: currentData.dedicationNote.slice(0, 400),
        s: 'b',
        i: generateShortId(),
        oc: 'Love',
        th: 'parchment',
        lg: 'english',
        ...(passcode.trim() ? { pc: passcode.trim() } : {}),
        dilsebook: {
          photos,
          theme: currentData.theme,
          originCity: currentData.originCity,
          headline: currentData.headline,
          songs: currentData.songs,
          chats: currentData.chats,
          dedicationNote: currentData.dedicationNote,
          musicTrack: currentData.musicTrack,
        },
      };
      const res = await saveCardAndBuildShareUrl(payload, editCardId || undefined);
      if (!res.ok || !res.url) {
        setStatusMsg(!res.ok && res.error ? res.error : 'Could not publish Dil Se Book.');
        return;
      }
      setPublishedUrl(res.url);
      setStatusMsg('Published & ready to share!');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ minHeight: '100dvh', background: '#FDF8F3', color: '#231214', padding: '16px' }}>
      <div
        style={{
          maxWidth: 1120,
          margin: '0 auto',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 16,
          flexWrap: 'wrap',
          gap: 10,
        }}
      >
        <div>
          <Link to={templatePath(productSlug)} style={{ fontSize: 13, color: '#7A1424', fontWeight: 600 }}>
            ← Back to Product
          </Link>
          <h1 style={{ margin: '4px 0 0', fontSize: 22, fontWeight: 800 }}>
            Dil Se Book (Vol. 1) Builder
          </h1>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            type="button"
            onClick={() => setShowMobilePreview((v) => !v)}
            style={{
              padding: '8px 14px',
              borderRadius: 10,
              border: '1px solid #7A1424',
              background: '#fff',
              color: '#7A1424',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            {showMobilePreview ? 'Edit Magazine' : 'Preview Magazine'}
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handlePublish()}
            style={{
              padding: '8px 18px',
              borderRadius: 10,
              border: 'none',
              background: '#7A1424',
              color: '#fff',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            {saving ? 'Publishing…' : canPublish ? 'Publish & Get Link' : `Publish · ₹${priceInr}`}
          </button>
        </div>
      </div>

      {statusMsg && (
        <div
          style={{
            maxWidth: 1120,
            margin: '0 auto 14px',
            padding: '10px 14px',
            borderRadius: 10,
            background: '#FFF3CD',
            border: '1px solid #E7B94B',
            fontSize: 13,
          }}
        >
          {statusMsg}{' '}
          {publishedUrl && (
            <a href={publishedUrl} target="_blank" rel="noreferrer" style={{ fontWeight: 700, color: '#7A1424' }}>
              Open Link →
            </a>
          )}
        </div>
      )}

      <div
        style={{
          maxWidth: 1120,
          margin: '0 auto',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))',
          gap: 20,
          alignItems: 'start',
        }}
      >
        {!showMobilePreview && (
          <div
            style={{
              background: '#fff',
              borderRadius: 16,
              padding: 18,
              border: '1px solid #EADBC8',
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
            }}
          >
            <label style={{ fontSize: 13, fontWeight: 700 }}>
              Press Theme
              <div style={{ display: 'flex', gap: 8, marginTop: 6, flexWrap: 'wrap' }}>
                {(Object.keys(DILSEBOOK_THEME_TOKENS) as DilSeBookTheme[]).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTheme(t)}
                    style={{
                      padding: '6px 12px',
                      borderRadius: 999,
                      border: theme === t ? '2px solid #7A1424' : '1px solid #D6C5B3',
                      background: theme === t ? '#FDF0F2' : '#fff',
                      fontSize: 12,
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    {DILSEBOOK_THEME_TOKENS[t].label}
                  </button>
                ))}
              </div>
            </label>

            <label style={{ fontSize: 13, fontWeight: 700 }}>
              Starring (Recipient Name)
              <input
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                maxLength={40}
                style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid #D6C5B3', marginTop: 4 }}
              />
            </label>

            <label style={{ fontSize: 13, fontWeight: 700 }}>
              Produced By (Your Name)
              <input
                value={senderName}
                onChange={(e) => setSenderName(e.target.value)}
                maxLength={40}
                style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid #D6C5B3', marginTop: 4 }}
              />
            </label>

            <label style={{ fontSize: 13, fontWeight: 700 }}>
              Boarding / Origin City
              <input
                value={originCity}
                onChange={(e) => setOriginCity(e.target.value)}
                maxLength={40}
                style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid #D6C5B3', marginTop: 4 }}
              />
            </label>

            <label style={{ fontSize: 13, fontWeight: 700 }}>
              Newspaper Front-Page Headline
              <input
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
                maxLength={120}
                style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid #D6C5B3', marginTop: 4 }}
              />
            </label>

            <label style={{ fontSize: 13, fontWeight: 700 }}>
              Mixtape Songs (one per line)
              <textarea
                rows={3}
                value={songsText}
                onChange={(e) => setSongsText(e.target.value)}
                style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid #D6C5B3', marginTop: 4 }}
              />
            </label>

            <label style={{ fontSize: 13, fontWeight: 700 }}>
              2 AM Chat Moments (one per line)
              <textarea
                rows={3}
                value={chatsText}
                onChange={(e) => setChatsText(e.target.value)}
                style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid #D6C5B3', marginTop: 4 }}
              />
            </label>

            <label style={{ fontSize: 13, fontWeight: 700 }}>
              Book photos ({photos.length}/4)
              <input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={processingPhotos || photos.length >= 4}
                onChange={async event => {
                  const files = Array.from(event.target.files ?? []);
                  event.target.value = '';
                  if (photos.length + files.length > 4 || files.some(f => f.size > 5242880 || !['image/jpeg','image/png','image/webp'].includes(f.type))) {
                    setStatusMsg('Choose up to four JPG, PNG or WebP photos, each under 5 MB.');
                    return;
                  }
                  setProcessingPhotos(true);
                  try {
                    const images = await Promise.all(files.map(f => compressImageToDataUrl(f, 520, .7)));
                    if (images.some(src => src.length > 450000)) throw new Error();
                    setPhotos(previous => [...previous, ...images]);
                    setStatusMsg(null);
                  } catch { setStatusMsg('Could not prepare that photo. Try a smaller image.'); }
                  finally { setProcessingPhotos(false); }
                }} />
            </label>
            {photos.map((photo, i) => <button key={i} type="button" onClick={() => setPhotos(items => items.filter((_, index) => index !== i))}>
              <img src={photo} width="44" height="44" style={{objectFit:'contain'}} alt="" /> Remove photo {i + 1}
            </button>)}
            <label style={{ fontSize: 13, fontWeight: 700 }}>
              Back-Cover Dedication Note
              <textarea
                rows={3}
                value={dedicationNote}
                onChange={(e) => setDedicationNote(e.target.value)}
                maxLength={500}
                style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid #D6C5B3', marginTop: 4 }}
              />
            </label>

            <label style={{ fontSize: 13, fontWeight: 700 }}>
              Music Vibe
              <select
                value={musicTrack}
                onChange={(e) => setMusicTrack(e.target.value as DilSeBookMusicTrack)}
                style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid #D6C5B3', marginTop: 4 }}
              >
                <option value="vintage-vinyl">Vintage Vinyl</option>
                <option value="soft-piano">Soft Piano</option>
                <option value="silent">Silent</option>
              </select>
            </label>

            <label style={{ fontSize: 13, fontWeight: 700 }}>
              Optional 4-Digit Passcode
              <input
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                maxLength={12}
                placeholder="Leave blank for open link"
                style={{ width: '100%', padding: 9, borderRadius: 8, border: '1px solid #D6C5B3', marginTop: 4 }}
              />
            </label>
          </div>
        )}

        <DevicePreview>
            <DilSeBookExperience manifest={manifest} data={currentData} mode="preview" />
          </DevicePreview>
      </div>

      <MohitAuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={() => {
          setAuthModalOpen(false);
          void refreshUserEntitlements();
        }}
      />

      <ProUpgradeModal
        open={showUpgrade}
        onClose={() => setShowUpgrade(false)}
        onUnlocked={() => {
          setShowUpgrade(false);
          void refreshUserEntitlements();
          void handlePublish();
        }}
        templateSlug={productSlug}
        templateTitle={manifest.name}
        templatePriceInr={priceInr}
      />
    </div>
  );
};
