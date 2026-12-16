import { useEffect, useMemo, useRef, useState, type ChangeEvent, type ReactNode } from 'react';
import { Experience } from './Experience';
import {
  BUILDER_SCREENS,
  EMPTY_PAYLOAD,
  LIMITS,
  builderPath,
  formatBirthday,
  nextId,
  sanitizePayload,
  validateScreen,
  type FieldErrors,
  type Payload,
} from './journey';
import { deleteViaHost, onHostMessage, postToHost, requestPublish, TEMPLATE_ID, uploadViaHost } from './sdk';

const DRAFT_KEY = `smooch_tpl_draft_${TEMPLATE_ID}_v1`;

interface Draft {
  payload: Payload;
  screen: string;
  history: string[];
  savedAt: number;
}

function loadDraft(): Draft | null {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const d = JSON.parse(raw) as Partial<Draft>;
    if (!d.payload || typeof d.screen !== 'string') return null;
    const payload = sanitizePayload(d.payload);
    // Local blob: previews do not survive a reload; host-issued media URLs do.
    payload.photos = payload.photos.filter((p) => !p.src.startsWith('blob:'));
    const screen = BUILDER_SCREENS.some((s) => s.id === d.screen) ? d.screen : 'names';
    return { payload, screen, history: Array.isArray(d.history) ? d.history.filter((h) => typeof h === 'string') : [], savedAt: Number(d.savedAt) || 0 };
  } catch {
    return null;
  }
}

const isHostMedia = (src: string) => src.startsWith('/uploads/tplmedia/');

export function Builder({ hostedDraft = null, hosted = false }: { hostedDraft?: Payload | null; hosted?: boolean }) {
  // Hosted: SmoochPage stores the draft server-side and sends it back on resume. Standalone: local storage.
  const restored = useMemo<Draft | null>(() => {
    if (!hosted) return loadDraft();
    if (!hostedDraft) return null;
    return { payload: hostedDraft, screen: 'names', history: [], savedAt: 0 };
  }, [hosted, hostedDraft]);
  const [payload, setPayload] = useState<Payload>(restored?.payload ?? EMPTY_PAYLOAD);
  const [screenId, setScreenId] = useState(restored?.screen ?? 'names');
  const [history, setHistory] = useState<string[]>(restored?.history ?? []);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [saved, setSaved] = useState<{ key: string; ok: boolean } | null>(null);
  const [resumeNotice, setResumeNotice] = useState(Boolean(restored && restored.payload.recipientName));
  const [previewing, setPreviewing] = useState(false);
  const [handedOff, setHandedOff] = useState(false);
  const [publishState, setPublishState] = useState<{ busy: boolean; error?: string }>({ busy: false });
  const [hostAck, setHostAck] = useState<{ key: string; ok: boolean } | null>(null);
  const pendingKey = useRef<string>('');
  const titleRef = useRef<HTMLHeadingElement>(null);

  const screen = BUILDER_SCREENS.find((s) => s.id === screenId)!;
  const path = builderPath(payload);
  const stepIndex = Math.max(0, path.indexOf(screenId));

  // Debounced autosave; the status is derived from whether the latest state has been written.
  const draftKey = JSON.stringify({ payload, screenId, history });
  const effective = hosted ? hostAck : saved;
  const saveState = !effective ? (restored ? 'saved' : 'idle') : effective.key !== draftKey ? 'saving' : effective.ok ? 'saved' : 'error';
  useEffect(() => {
    if (!hosted) return;
    return onHostMessage((m) => {
      if (m.type === 'draft-saved') setHostAck({ key: pendingKey.current, ok: m.ok === true });
    });
  }, [hosted]);
  useEffect(() => {
    const t = setTimeout(() => {
      if (hosted) {
        // Only host media URLs survive; local previews are never sent.
        pendingKey.current = draftKey;
        postToHost('draft', { payload: { ...payload, photos: payload.photos.filter((p) => isHostMedia(p.src)) } });
        return;
      }
      try {
        const draft: Draft = { payload, screen: screenId, history, savedAt: Date.now() };
        localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
        setSaved({ key: draftKey, ok: true });
      } catch {
        setSaved({ key: draftKey, ok: false });
      }
    }, 900);
    return () => clearTimeout(t);
  }, [draftKey, payload, screenId, history, hosted]);

  useEffect(() => {
    titleRef.current?.focus({ preventScroll: false });
  }, [screenId]);

  const set = <K extends keyof Payload>(key: K, value: Payload[K]) => {
    setPayload((p) => ({ ...p, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const goNext = () => {
    const errs = validateScreen(screenId, payload);
    setErrors(errs);
    if (Object.values(errs).some(Boolean)) return;
    const to = nextId(screen.next, payload as unknown as Record<string, unknown>);
    if (!to) return;
    setHistory((h) => [...h, screenId]);
    setScreenId(to);
  };
  const goBack = () => {
    setHistory((h) => {
      const prev = h[h.length - 1];
      if (prev) setScreenId(prev);
      return h.slice(0, -1);
    });
    setErrors({});
  };
  const jumpTo = (id: string) => {
    setHistory((h) => [...h, screenId]);
    setScreenId(id);
  };
  // Inline two-step confirmation: window.confirm() is blocked inside the sandboxed host frame (no allow-modals).
  const [resetArmed, setResetArmed] = useState(false);
  const reset = () => {
    if (!resetArmed) {
      setResetArmed(true);
      return;
    }
    setResetArmed(false);
    payload.photos.forEach((p) => p.src.startsWith('blob:') && URL.revokeObjectURL(p.src));
    setPayload(EMPTY_PAYLOAD);
    setHistory([]);
    setScreenId('names');
    setErrors({});
    setResumeNotice(false);
  };

  if (previewing) {
    // Shown inside a phone-sized frame on wide screens; full screen on phones.
    return (
      <div className="phone-stage" data-testid="preview-stage">
        <div className="phone-frame">
          <div className="phone-screen">
            <Experience payload={payload} onExit={() => setPreviewing(false)} />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`builder palette-${payload.palette}`} data-testid="builder" data-screen={screenId}>
      <header className="b-head">
        <div>
          <p className="kicker">Lights-On Birthday Surprise</p>
          <p className="b-progress" aria-live="polite">
            Step {stepIndex + 1} of {path.length}
          </p>
        </div>
        <span className={`save save-${saveState}`} role="status">
          {saveState === 'saving' ? 'Saving…' : saveState === 'saved' ? '✓ Draft saved' : saveState === 'error' ? 'Could not save draft' : ''}
        </span>
      </header>
      <div className="b-bar" aria-hidden="true">
        <span style={{ width: `${((stepIndex + 1) / path.length) * 100}%` }} />
      </div>

      {resumeNotice && (
        <div className="notice" role="status">
          Welcome back! We restored your draft for {restored?.payload.recipientName}.
          <button type="button" className="link" onClick={() => setResumeNotice(false)}>
            Continue
          </button>
          <StartOver armed={resetArmed} onStart={reset} onKeep={() => setResetArmed(false)} />
        </div>
      )}

      <form
        className="b-card"
        onSubmit={(e) => {
          e.preventDefault();
          if (screenId !== 'review') goNext();
        }}
        noValidate
      >
        <h1 ref={titleRef} tabIndex={-1}>
          {screen.title}
        </h1>
        <p className="b-desc">{screen.description}</p>

        {screenId === 'names' && (
          <>
            <TextField id="recipientName" label="Birthday person’s name" value={payload.recipientName} max={LIMITS.name} error={errors.recipientName} onChange={(v) => set('recipientName', v)} placeholder="e.g. Aarav" autoFocus />
            <TextField id="senderName" label="Your name" help="Shown on the letter and the final screen." value={payload.senderName} max={LIMITS.name} error={errors.senderName} onChange={(v) => set('senderName', v)} placeholder="e.g. Riya" />
          </>
        )}

        {screenId === 'birthday' && (
          <>
            <Field id="birthdayDate" label="Birthday date (optional)" help="Shown as a small chip, e.g. “28 September”. The year is never shown." error={errors.birthdayDate}>
              <input id="birthdayDate" name="birthdayDate" type="date" value={payload.birthdayDate} onChange={(e) => set('birthdayDate', e.target.value)} />
            </Field>
            {payload.birthdayDate && <p className="hint">Preview: 🎂 {formatBirthday(payload.birthdayDate)}</p>}
            <label className="toggle">
              <input type="checkbox" name="showAge" checked={payload.showAge} onChange={(e) => set('showAge', e.target.checked)} />
              <span>Mention the age they’re turning</span>
            </label>
            {payload.showAge && (
              <Field id="age" label="Age they’re turning" error={errors.age}>
                <input
                  id="age"
                  name="age"
                  type="number"
                  inputMode="numeric"
                  min={LIMITS.ageMin}
                  max={LIMITS.ageMax}
                  value={payload.age ?? ''}
                  onChange={(e) => set('age', e.target.value === '' ? null : Math.trunc(Number(e.target.value)))}
                />
              </Field>
            )}
          </>
        )}

        {screenId === 'style' && (
          <>
            <fieldset className="choices">
              <legend>Opening</legend>
              <Choice name="surpriseStart" value="lights" checked={payload.surpriseStart === 'lights'} onChange={() => set('surpriseStart', 'lights')} title="Lights-off reveal" text="A dark room. They flip the switch to reveal the party." />
              <Choice name="surpriseStart" value="straight" checked={payload.surpriseStart === 'straight'} onChange={() => set('surpriseStart', 'straight')} title="Straight to the party" text="Skip the dark room and open on the birthday banner." />
            </fieldset>
            <fieldset className="choices swatches">
              <legend>Colours</legend>
              {(['blush', 'lavender', 'sunshine'] as const).map((p) => (
                <Choice key={p} name="palette" value={p} checked={payload.palette === p} onChange={() => set('palette', p)} title={p[0].toUpperCase() + p.slice(1)} text="" swatch={p} />
              ))}
            </fieldset>
          </>
        )}

        {screenId === 'photosChoice' && (
          <fieldset className="choices">
            <legend className="sr-only">Add photos?</legend>
            <Choice name="addPhotos" value="yes" checked={payload.addPhotos === 'yes'} onChange={() => set('addPhotos', 'yes')} title="Yes, add photos" text={`Up to ${LIMITS.photosMax} polaroids with short captions.`} />
            <Choice name="addPhotos" value="no" checked={payload.addPhotos === 'no'} onChange={() => setPayload((p) => ({ ...p, addPhotos: 'no', photos: [] }))} title="No photos" text="The surprise goes straight from the wish to your letter." />
          </fieldset>
        )}

        {screenId === 'photos' && <PhotosEditor payload={payload} setPayload={setPayload} error={errors.photos} hosted={hosted} />}

        {screenId === 'letter' && (
          <>
            <Field id="letter" label="Your letter" help="Line breaks become paragraphs." error={errors.letter}>
              <textarea id="letter" name="letter" rows={8} maxLength={LIMITS.letterMax} value={payload.letter} onChange={(e) => set('letter', e.target.value)} placeholder="Happy birthday! I wanted to make you something that feels like you…" />
              <span className="count">
                {payload.letter.length}/{LIMITS.letterMax}
              </span>
            </Field>
            <TextField id="signoff" label="Sign-off" value={payload.signoff} max={LIMITS.signoff} error={errors.signoff} onChange={(v) => set('signoff', v)} />
            <details className="more">
              <summary>More touches (optional)</summary>
              <TextField id="wishLine" label="Line after the wish" help="Default: “Somewhere, a star just said yes.”" value={payload.wishLine} max={LIMITS.wishLine} error={errors.wishLine} onChange={(v) => set('wishLine', v)} />
              <TextField id="finaleLine" label="Final screen line" help="Default: “Today is all yours. Enjoy every minute.”" value={payload.finaleLine} max={LIMITS.finaleLine} error={errors.finaleLine} onChange={(v) => set('finaleLine', v)} />
            </details>
          </>
        )}

        {screenId === 'review' && (
          <>
            <dl className="summary">
              <Row label="For" value={payload.recipientName} edit={() => jumpTo('names')} />
              <Row label="From" value={payload.senderName} edit={() => jumpTo('names')} />
              <Row label="Birthday" value={[payload.birthdayDate && formatBirthday(payload.birthdayDate), payload.showAge && payload.age ? `turning ${payload.age}` : ''].filter(Boolean).join(', ') || 'Not shown'} edit={() => jumpTo('birthday')} />
              <Row label="Opening" value={payload.surpriseStart === 'lights' ? 'Lights-off reveal' : 'Straight to the party'} edit={() => jumpTo('style')} />
              <Row label="Photos" value={payload.photos.length ? `${payload.photos.length} memories` : 'None'} edit={() => jumpTo('photosChoice')} />
              <Row label="Letter" value={`${payload.letter.trim().slice(0, 60)}${payload.letter.length > 60 ? '…' : ''}`} edit={() => jumpTo('letter')} />
            </dl>
            <button type="button" className="cta" onClick={() => setPreviewing(true)} data-testid="preview-experience">
              ▶ Preview the surprise
            </button>
            <button
              type="button"
              className="cta ghost"
              disabled={publishState.busy}
              onClick={async () => {
                if (!hosted) {
                  postToHost('publish-request', { payload });
                  setHandedOff(true);
                  return;
                }
                setPublishState({ busy: true });
                const r = await requestPublish(payload);
                setPublishState({ busy: false, error: r.ok ? undefined : r.error });
                if (r.ok) setHandedOff(true);
              }}
              data-testid="finish"
            >
              {publishState.busy ? 'Publishing…' : 'Looks perfect, continue'}
            </button>
            {publishState.error && (
              <p className="error" role="alert" data-testid="publish-error">
                {publishState.error}
              </p>
            )}
            {handedOff && (
              <p className="hint" role="status">
                Saved. SmoochPage takes it from here (checkout and your share link are handled on the next screen).
              </p>
            )}
          </>
        )}

        <div className="b-actions">
          {history.length > 0 && (
            <button type="button" className="cta ghost" onClick={goBack} data-testid="back">
              ← Back
            </button>
          )}
          {screenId !== 'review' && (
            <button type="submit" className="cta" data-testid="continue">
              {screen.next.find((t) => t.to === nextId(screen.next, payload as unknown as Record<string, unknown>))?.label ?? 'Continue'} →
            </button>
          )}
        </div>
      </form>
      <StartOver armed={resetArmed} onStart={reset} onKeep={() => setResetArmed(false)} className="reset" />
    </div>
  );
}

function StartOver({ armed, onStart, onKeep, className = '' }: { armed: boolean; onStart: () => void; onKeep: () => void; className?: string }) {
  if (armed) {
    return (
      <span className={`start-over armed ${className}`} role="group" aria-label="Confirm start over">
        <span>This clears everything you have written.</span>
        <button type="button" className="cta ghost small" onClick={onKeep} autoFocus>
          Keep my draft
        </button>
        <button type="button" className="link danger" onClick={onStart}>
          Yes, start over
        </button>
      </span>
    );
  }
  return (
    <button type="button" className={`link start-over ${className}`} onClick={onStart}>
      Start over
    </button>
  );
}

function Field({ id, label, help, error, children }: { id: string; label: string; help?: string; error?: string; children: ReactNode }) {
  return (
    <div className={`field ${error ? 'has-error' : ''}`}>
      <label htmlFor={id}>{label}</label>
      {help && (
        <p className="help" id={`${id}-help`}>
          {help}
        </p>
      )}
      {children}
      {error && (
        <p className="error" id={`${id}-error`} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

function TextField(props: { id: string; label: string; help?: string; value: string; max: number; error?: string; onChange: (v: string) => void; placeholder?: string; autoFocus?: boolean }) {
  return (
    <Field id={props.id} label={props.label} help={props.help} error={props.error}>
      <input
        id={props.id}
        name={props.id}
        type="text"
        value={props.value}
        maxLength={props.max}
        placeholder={props.placeholder}
        aria-invalid={Boolean(props.error)}
        aria-describedby={[props.help && `${props.id}-help`, props.error && `${props.id}-error`].filter(Boolean).join(' ') || undefined}
        onChange={(e) => props.onChange(e.target.value)}
        autoComplete="off"
      />
    </Field>
  );
}

function Choice(props: { name: string; value: string; checked: boolean; onChange: () => void; title: string; text: string; swatch?: string }) {
  return (
    <label className={`choice ${props.checked ? 'on' : ''}`}>
      <input type="radio" name={props.name} value={props.value} checked={props.checked} onChange={props.onChange} />
      {props.swatch && <span className={`swatch palette-${props.swatch}`} aria-hidden="true" />}
      <span>
        <strong>{props.title}</strong>
        {props.text && <small>{props.text}</small>}
      </span>
    </label>
  );
}

function Row({ label, value, edit }: { label: string; value: string; edit: () => void }) {
  return (
    <div className="sum-row">
      <dt>{label}</dt>
      <dd>{value}</dd>
      <button type="button" className="link" onClick={edit} aria-label={`Edit ${label}`}>
        Edit
      </button>
    </div>
  );
}

function PhotosEditor({ payload, setPayload, error, hosted }: { payload: Payload; setPayload: (fn: (p: Payload) => Payload) => void; error?: string; hosted: boolean }) {
  const [msg, setMsg] = useState('');
  const [uploading, setUploading] = useState(0);
  const onFiles = (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    const room = LIMITS.photosMax - payload.photos.length;
    const accepted: { src: string; caption: string }[] = [];
    const valid: File[] = [];
    const problems: string[] = [];
    for (const f of files.slice(0, Math.max(0, room))) {
      if (!(LIMITS.photoMimes as readonly string[]).includes(f.type)) problems.push(`${f.name}: use JPG, PNG or WebP`);
      else if (f.size > LIMITS.photoBytes) problems.push(`${f.name}: larger than 8 MB`);
      // Standalone preview only: a local object URL that never leaves the device.
      else if (!hosted) accepted.push({ src: URL.createObjectURL(f), caption: '' });
      else valid.push(f);
    }
    if (files.length > room) problems.push(`Only ${LIMITS.photosMax} photos fit`);
    setMsg(problems.join('. '));
    if (accepted.length) setPayload((p) => ({ ...p, photos: [...p.photos, ...accepted] }));
    // Hosted: SmoochPage uploads, re-encodes and stores each photo, and returns a host media URL.
    for (const f of valid) {
      setUploading((n) => n + 1);
      void uploadViaHost(f).then((r) => {
        setUploading((n) => n - 1);
        if (r.ok) setPayload((p) => (p.photos.length >= LIMITS.photosMax ? p : { ...p, photos: [...p.photos, { src: r.url, caption: '' }] }));
        else setMsg((m) => [m, `${f.name}: ${r.error}`].filter(Boolean).join('. '));
      });
    }
  };
  const update = (i: number, caption: string) => setPayload((p) => ({ ...p, photos: p.photos.map((ph, j) => (j === i ? { ...ph, caption } : ph)) }));
  const remove = (i: number) =>
    setPayload((p) => {
      const ph = p.photos[i];
      if (ph?.src.startsWith('blob:')) URL.revokeObjectURL(ph.src);
      else if (ph && hosted && isHostMedia(ph.src)) deleteViaHost(ph.src);
      return { ...p, photos: p.photos.filter((_, j) => j !== i) };
    });
  const move = (i: number, d: -1 | 1) =>
    setPayload((p) => {
      const arr = [...p.photos];
      const j = i + d;
      if (j < 0 || j >= arr.length) return p;
      [arr[i], arr[j]] = [arr[j], arr[i]];
      return { ...p, photos: arr };
    });
  return (
    <div className={`field ${error ? 'has-error' : ''}`}>
      <p className="help">Photos appear as polaroids in the order below. JPG, PNG or WebP, up to 8 MB each.</p>
      <ul className="photo-list">
        {payload.photos.map((ph, i) => (
          <li key={ph.src}>
            <img src={ph.src} alt="" />
            <input type="text" aria-label={`Caption for photo ${i + 1}`} placeholder="Caption (optional)" maxLength={LIMITS.caption} value={ph.caption} onChange={(e) => update(i, e.target.value)} />
            <div className="photo-tools">
              <button type="button" className="icon-btn" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move photo ${i + 1} earlier`}>
                ↑
              </button>
              <button type="button" className="icon-btn" onClick={() => move(i, 1)} disabled={i === payload.photos.length - 1} aria-label={`Move photo ${i + 1} later`}>
                ↓
              </button>
              <button type="button" className="icon-btn" onClick={() => remove(i)} aria-label={`Remove photo ${i + 1}`}>
                ✕
              </button>
            </div>
          </li>
        ))}
      </ul>
      {uploading > 0 && (
        <p className="hint" role="status" data-testid="photo-uploading">
          Uploading {uploading} photo{uploading === 1 ? '' : 's'}…
        </p>
      )}
      {payload.photos.length < LIMITS.photosMax && (
        <label className="upload">
          <input type="file" accept={LIMITS.photoMimes.join(',')} multiple onChange={onFiles} data-testid="photo-input" />
          <span>＋ Add photos ({payload.photos.length}/{LIMITS.photosMax})</span>
        </label>
      )}
      {msg && (
        <p className="error" role="alert">
          {msg}
        </p>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
