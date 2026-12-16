import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Award, CheckCircle2, Heart, RotateCcw, Share2, Sparkles, Volume2, VolumeX } from 'lucide-react';
import type { TemplateExperienceProps } from '../types';
import { BOARDEXAM_DEFAULT_DATA, type BoardExamMusicTrack, type BoardExamStickerId } from './manifest';
import { BoardExamStickerSvg, startBoardExamMusic } from './stickers';
import './boardexam.css';

export interface BoardExamExperienceData {
  recipientName: string;
  senderName: string;
  examTitle: string;
  examYear: string;
  introNote: string;
  musicTrack: BoardExamMusicTrack;
  stickers: BoardExamStickerId[];
  questions: {
    id: string;
    prompt: string;
    options: string[];
    correctIndex: number;
    dare: string;
    sweetNote: string;
  }[];
  certificateTitle: string;
  passMessage: string;
  hugTokenReward: string;
}

type ExamStage = 'cover' | 'intro' | 'quiz' | 'certificate';

export const BoardExamExperience: React.FC<TemplateExperienceProps<BoardExamExperienceData>> = ({
  data,
  mode,
  onShare,
  onReplay,
}) => {
  const recipient = (data.recipientName || 'Aanya').trim();
  const sender = (data.senderName || 'Kabir').trim();
  const questions = data.questions?.length ? data.questions : BOARDEXAM_DEFAULT_DATA.questions;
  const stickers = (data.stickers?.length ? data.stickers : BOARDEXAM_DEFAULT_DATA.stickers).slice(0, 4);

  const [stage, setStage] = useState<ExamStage>('cover');
  const [qIdx, setQIdx] = useState(0);
  const [selectedOpt, setSelectedOpt] = useState<number | null>(null);
  const [dareAccepted, setDareAccepted] = useState(false);
  const [hugTokens, setHugTokens] = useState(0);
  const [daresCollected, setDaresCollected] = useState<string[]>([]);
  const [musicOn, setMusicOn] = useState(false);
  const stopMusicRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      stopMusicRef.current?.();
      stopMusicRef.current = null;
    };
  }, []);

  const toggleMusic = (forceStart = false) => {
    if (data.musicTrack === 'silent') return;
    if (musicOn && !forceStart) {
      stopMusicRef.current?.();
      stopMusicRef.current = null;
      setMusicOn(false);
      return;
    }
    if (!stopMusicRef.current) {
      stopMusicRef.current = startBoardExamMusic(data.musicTrack || 'romantic-piano');
      setMusicOn(true);
    }
  };

  const resetExam = () => {
    setStage('cover');
    setQIdx(0);
    setSelectedOpt(null);
    setDareAccepted(false);
    setHugTokens(0);
    setDaresCollected([]);
    onReplay?.();
  };

  const currentQ = questions[qIdx] ?? questions[0];
  const isAnswered = selectedOpt !== null;
  const isCorrect = isAnswered && selectedOpt === currentQ.correctIndex;

  const handleChooseOption = (optIdx: number) => {
    if (isAnswered) return;
    setSelectedOpt(optIdx);
    if (optIdx === currentQ.correctIndex) {
      setHugTokens((t) => t + 1);
      setDareAccepted(true);
    } else {
      setDareAccepted(false);
      setDaresCollected((prev) => (prev.includes(currentQ.dare) ? prev : [...prev, currentQ.dare]));
    }
  };

  const handleNextQuestion = () => {
    if (!isAnswered || (!isCorrect && !dareAccepted)) return;
    if (qIdx + 1 < questions.length) {
      setQIdx((i) => i + 1);
      setSelectedOpt(null);
      setDareAccepted(false);
    } else {
      setStage('certificate');
    }
  };

  const gradeInfo = useMemo(() => {
    const total = questions.length || 1;
    const pct = hugTokens / total;
    if (pct >= 0.9) return { grade: 'A+', note: 'Soulmate Topper!' };
    if (pct >= 0.7) return { grade: 'A', note: 'Passed with Extra Love' };
    if (pct >= 0.5) return { grade: 'B+', note: 'Passed with Cute Dares' };
    return { grade: 'A*', note: 'Passed with Extra Cheering & Cuddles' };
  }, [hugTokens, questions.length]);

  const progressPct =
    stage === 'cover'
      ? 10
      : stage === 'intro'
        ? 20
        : stage === 'quiz'
          ? Math.round(20 + ((qIdx + (isAnswered ? 1 : 0)) / Math.max(1, questions.length)) * 70)
          : 100;

  return (
    <div className="be-root" data-testid="boardexam-experience">
      <div className={`be-stage ${mode === 'preview' ? 'is-preview' : ''}`}>
        <div className="be-topbar">
          <div className="be-brand-title">{data.examTitle || 'Girlfriend Board Exam'}</div>
          <div className="be-token-pill" data-testid="be-hug-tokens">
            <Heart size={14} fill="#EC4899" color="#EC4899" />
            <span>
              {hugTokens} Hug {hugTokens === 1 ? 'Token' : 'Tokens'}
            </span>
          </div>
        </div>

        <div className="be-notebook">
          <div className="be-ribbon-top" aria-hidden="true" />
          <div className="be-washi left" aria-hidden="true" />
          <div className="be-washi right" aria-hidden="true" />

          {stickers.map((st, idx) => (
            <div key={st} className={`be-sticker-slot s${idx}`}>
              <BoardExamStickerSvg id={st} size={mode === 'preview' ? 42 : 52} />
            </div>
          ))}

          <div className="be-progress-track" aria-label="Exam progress">
            <div className="be-progress-fill" style={{ width: `${progressPct}%` }} />
          </div>

          {stage === 'cover' && (
            <div style={{ textAlign: 'center', padding: '6px 0' }}>
              <span className="be-year-pill">Board Exam {data.examYear || '2026'}</span>
              <h1 className="be-exam-h1">{data.examTitle || 'Girlfriend Board Exam'}</h1>
              <p style={{ fontSize: 13.5, color: '#6B4257', margin: '0 0 6px' }}>
                A special test crafted for <strong>{recipient}</strong> by <strong>{sender}</strong>
              </p>

              <button
                type="button"
                className="be-envelope-btn"
                data-testid="be-open-envelope"
                onClick={() => {
                  toggleMusic(true);
                  setStage('intro');
                }}
                aria-label="Tap the letter to open it"
              >
                <div className="be-envelope-box">
                  <div className="be-envelope-card-peek">
                    Dear {recipient},<br />
                    An exam just for you — {sender}
                  </div>
                  <div className="be-envelope-flap" />
                  <div className="be-wax-seal" aria-hidden="true">
                    ♥
                  </div>
                </div>
              </button>

              <p style={{ fontSize: 13, fontWeight: 700, color: '#BE185D', fontStyle: 'italic', margin: 0 }}>
                Tap the letter to break the seal
              </p>
            </div>
          )}

          {stage === 'intro' && (
            <div>
              <span className="be-year-pill">Exam Rules</span>
              <h2 className="be-exam-h1">Dear {recipient},</h2>
              <p style={{ fontSize: 14.5, lineHeight: 1.65, color: '#3A2330', margin: '8px 0 16px' }}>
                {data.introNote || BOARDEXAM_DEFAULT_DATA.introNote}
              </p>
              <div
                style={{
                  background: '#FFF5F9',
                  border: '1px dashed rgba(200,56,90,0.35)',
                  borderRadius: 14,
                  padding: '12px 14px',
                  fontSize: 13,
                  marginBottom: 18,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                }}
              >
                <div>
                  <strong>Right answer:</strong> Earn <strong>+1 Hug Token</strong> ♡
                </div>
                <div>
                  <strong>Wrong answer:</strong> Unlock a playful <strong>Dare</strong> from {sender}
                </div>
                <div>
                  <strong>Total Questions:</strong> {questions.length}
                </div>
              </div>
              <button
                type="button"
                className="be-cta-btn"
                data-testid="be-start-exam"
                onClick={() => setStage('quiz')}
              >
                <span>Start My Exam →</span>
              </button>
            </div>
          )}

          {stage === 'quiz' && currentQ && (
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <span className="be-year-pill">
                  Question {qIdx + 1} / {questions.length}
                </span>
                <span style={{ fontSize: 12, fontWeight: 700, color: '#6B4257' }}>
                  Correct = +1 Hug Token
                </span>
              </div>

              <h2 className="be-exam-h1" style={{ fontSize: 23, marginBottom: 14 }}>
                {currentQ.prompt}
              </h2>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {currentQ.options.map((opt, idx) => {
                  const isPicked = selectedOpt === idx;
                  const cls = [
                    'be-option-btn',
                    isAnswered && idx === currentQ.correctIndex ? 'is-correct' : '',
                    isPicked && idx !== currentQ.correctIndex ? 'is-wrong' : '',
                  ]
                    .filter(Boolean)
                    .join(' ');
                  return (
                    <button
                      key={`${currentQ.id}_${idx}`}
                      type="button"
                      className={cls}
                      disabled={isAnswered}
                      onClick={() => handleChooseOption(idx)}
                    >
                      <span
                        style={{
                          width: 26,
                          height: 26,
                          borderRadius: 999,
                          background: 'rgba(200,56,90,0.1)',
                          color: '#9D174D',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: 12,
                          fontWeight: 800,
                          flexShrink: 0,
                        }}
                      >
                        {String.fromCharCode(65 + idx)}
                      </span>
                      <span>{opt}</span>
                    </button>
                  );
                })}
              </div>

              {isAnswered && isCorrect && (
                <div className="be-feedback-card is-token" data-testid="be-token-earned">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 800, marginBottom: 4 }}>
                    <Sparkles size={16} />
                    <span>+1 Hug Token Earned!</span>
                  </div>
                  <div>{currentQ.sweetNote || 'You know me so well!'}</div>
                </div>
              )}

              {isAnswered && !isCorrect && (
                <div className="be-feedback-card is-dare" data-testid="be-dare-card">
                  <div style={{ fontWeight: 800, marginBottom: 4 }}>Oops! Dare Unlocked:</div>
                  <div style={{ marginBottom: 10 }}>{currentQ.dare}</div>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontWeight: 700 }}>
                    <input
                      type="checkbox"
                      checked={dareAccepted}
                      onChange={(e) => setDareAccepted(e.target.checked)}
                    />
                    <span>I accept this dare!</span>
                  </label>
                </div>
              )}

              {isAnswered && (
                <div style={{ marginTop: 16 }}>
                  <button
                    type="button"
                    className="be-cta-btn"
                    data-testid="be-next-question"
                    disabled={!isCorrect && !dareAccepted}
                    onClick={handleNextQuestion}
                  >
                    <span>
                      {qIdx + 1 < questions.length ? 'Next Question →' : 'Reveal Certificate of Love →'}
                    </span>
                  </button>
                </div>
              )}
            </div>
          )}

          {stage === 'certificate' && (
            <div style={{ textAlign: 'center' }} data-testid="be-certificate">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <span className="be-cert-stamp">PASS</span>
                <Award size={28} color="#C8385A" />
              </div>

              <h2 className="be-exam-h1" style={{ marginTop: 4 }}>
                {data.certificateTitle || 'Certificate of Love'}
              </h2>
              <p style={{ fontSize: 13, color: '#6B4257', margin: '0 0 4px' }}>Proudly awarded to</p>
              <div style={{ fontFamily: 'Cormorant Garamond, Georgia, serif', fontSize: 28, fontWeight: 700, color: '#1D223B' }}>
                {recipient}
              </div>

              <div className="be-score-circle">
                <div style={{ fontSize: 24, fontWeight: 900, color: '#9D174D' }}>
                  {hugTokens}/{questions.length}
                </div>
                <div style={{ fontSize: 12, fontWeight: 800, color: '#BE185D' }}>Grade {gradeInfo.grade}</div>
              </div>

              <p style={{ fontSize: 14, fontWeight: 600, color: '#3A2330', margin: '6px 0 12px' }}>
                {data.passMessage || gradeInfo.note}
              </p>

              <div
                style={{
                  background: '#FFF5F9',
                  border: '1.5px solid #FBCFE8',
                  borderRadius: 14,
                  padding: '12px 14px',
                  marginBottom: 14,
                  textAlign: 'left',
                  fontSize: 13,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 800, color: '#BE185D', marginBottom: 4 }}>
                  <CheckCircle2 size={15} />
                  <span>
                    Hug Tokens Earned: {hugTokens} {hugTokens === 1 ? 'Token' : 'Tokens'}
                  </span>
                </div>
                <div style={{ color: '#4A2B3B' }}>{data.hugTokenReward || BOARDEXAM_DEFAULT_DATA.hugTokenReward}</div>
                {daresCollected.length > 0 && (
                  <div style={{ marginTop: 8, paddingTop: 8, borderTop: '1px dashed rgba(200,56,90,0.25)' }}>
                    <strong>Dares Accepted ({daresCollected.length}):</strong>
                    <ul style={{ margin: '4px 0 0 16px', padding: 0 }}>
                      {daresCollected.map((d, i) => (
                        <li key={i}>{d}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, fontWeight: 700, color: '#6B4257', marginBottom: 16 }}>
                <span>Signed: {sender}</span>
                <span>Board Year {data.examYear || '2026'}</span>
              </div>

              <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
                <button type="button" className="be-cta-btn" onClick={resetExam}>
                  <RotateCcw size={15} />
                  <span>Replay Exam</span>
                </button>
                {onShare && (
                  <button
                    type="button"
                    className="be-cta-btn"
                    style={{ background: '#1D223B' }}
                    onClick={onShare}
                  >
                    <Share2 size={15} />
                    <span>Share</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {mode === 'published' && data.musicTrack !== 'silent' && (
          <button
            type="button"
            className="be-music-fab"
            onClick={() => toggleMusic(false)}
            aria-label={musicOn ? 'Mute exam music' : 'Play exam music'}
          >
            {musicOn ? <Volume2 size={18} /> : <VolumeX size={18} />}
          </button>
        )}
      </div>
    </div>
  );
};
