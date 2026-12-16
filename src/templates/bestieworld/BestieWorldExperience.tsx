import React, { useState } from 'react';
import { Heart, RotateCcw, Sparkles } from 'lucide-react';
import type { TemplateExperienceProps } from '../types';
import {
  BESTIEWORLD_DEFAULT_DATA,
  BESTIEWORLD_THEMES,
  type BestieWorldData,
} from './manifest';
import './bestieworld.css';

type Stage = 'welcome' | 'memories' | 'quiz' | 'jar' | 'hug';

export const BestieWorldExperience: React.FC<TemplateExperienceProps> = ({
  data: rawData,
  mode = 'preview',
  onReplay,
}) => {
  const data = {
    ...BESTIEWORLD_DEFAULT_DATA,
    ...(rawData as Partial<BestieWorldData>),
  };

  const themeObj = BESTIEWORLD_THEMES[data.theme] ?? BESTIEWORLD_THEMES.original;
  const recipient = data.recipientName || 'Riya';
  const sender = data.senderName || 'Aanya';
  const memories =
    Array.isArray(data.memories) && data.memories.length >= 2
      ? data.memories
      : BESTIEWORLD_DEFAULT_DATA.memories;
  const quiz =
    Array.isArray(data.quiz) && data.quiz.length > 0
      ? data.quiz
      : BESTIEWORLD_DEFAULT_DATA.quiz;
  const jarNotes =
    Array.isArray(data.jarNotes) && data.jarNotes.length >= 2
      ? data.jarNotes
      : BESTIEWORLD_DEFAULT_DATA.jarNotes;

  const [stage, setStage] = useState<Stage>('welcome');
  const [quizIdx, setQuizIdx] = useState(0);
  const [answers, setAnswers] = useState<number[]>([]);
  const [jarIdx, setJarIdx] = useState<number>(-1);
  const [hugCount, setHugCount] = useState(0);

  const currentQ = quiz[quizIdx];
  const score = answers.reduce(
    (acc, ans, i) => (quiz[i] && ans === quiz[i].correctIndex ? acc + 1 : acc),
    0
  );

  const resetAll = () => {
    setStage('welcome');
    setQuizIdx(0);
    setAnswers([]);
    setJarIdx(-1);
    setHugCount(0);
    onReplay?.();
  };

  return (
    <div
      className="bw-root"
      style={{ background: themeObj.bg }}
      data-testid="bestieworld-experience"
    >
      <div className={`bw-stage ${mode === 'preview' ? 'is-preview' : ''}`}>
        {stage === 'welcome' && (
          <div className="bw-card" data-testid="bw-welcome-stage">
            <div style={{ fontSize: 42, marginBottom: 6 }} aria-hidden="true">
              🧸🐶
            </div>
            <div style={{ fontSize: 12.5, color: '#64748B', fontWeight: 600 }}>
              a little surprise for
            </div>
            <h1 style={{ fontFamily: 'Cormorant Garamond, Georgia, serif', fontSize: 36, margin: '4px 0 8px' }}>
              Hey <span style={{ color: themeObj.accent }}>{recipient}</span>!
            </h1>
            <p style={{ fontSize: 14, color: '#475569', margin: '0 0 20px' }}>
              {data.welcomeLine || BESTIEWORLD_DEFAULT_DATA.welcomeLine}
            </p>
            <button
              type="button"
              className="bw-btn"
              style={{ background: themeObj.accent }}
              data-testid="bw-enter-btn"
              onClick={() => setStage('memories')}
            >
              Enter our world ♡
            </button>
            <div style={{ fontSize: 12.5, fontWeight: 700, color: themeObj.accent, marginTop: 16 }}>
              with love, {sender}
            </div>
          </div>
        )}

        {stage === 'memories' && (
          <div className="bw-card" data-testid="bw-memories-stage">
            <h2 style={{ fontFamily: 'Cormorant Garamond, Georgia, serif', fontSize: 28, margin: '0 0 4px' }}>
              Our Favorite Chapters
            </h2>
            <p style={{ fontSize: 13, color: '#64748B', margin: 0 }}>
              A quick highlight reel of why you&rsquo;re the best.
            </p>

            <div className="bw-mem-grid">
              {memories.map((m, idx) => (
                <div key={m.id || idx} className="bw-mem-card">
                  <div style={{ fontSize: 10.5, fontWeight: 800, color: themeObj.accent, textTransform: 'uppercase' }}>
                    {m.date}
                  </div>
                  <div style={{ fontWeight: 800, fontSize: 14, margin: '3px 0' }}>{m.title}</div>
                  <div style={{ fontSize: 12.5, lineHeight: 1.45, color: '#475569' }}>{m.note}</div>
                </div>
              ))}
            </div>

            <button
              type="button"
              className="bw-btn"
              style={{ background: themeObj.accent }}
              data-testid="bw-to-quiz"
              onClick={() => setStage('quiz')}
            >
              Take the Bestie Quiz →
            </button>
          </div>
        )}

        {stage === 'quiz' && currentQ && (
          <div className="bw-card" data-testid="bw-quiz-stage">
            <div style={{ fontSize: 11.5, fontWeight: 800, color: themeObj.accent, marginBottom: 6 }}>
              Question {quizIdx + 1} of {quiz.length}
            </div>
            <h2 style={{ fontFamily: 'Cormorant Garamond, Georgia, serif', fontSize: 25, margin: '0 0 14px' }}>
              {currentQ.question}
            </h2>

            <div style={{ display: 'grid', gap: 8, marginBottom: 16 }}>
              {currentQ.options.map((opt, idx) => (
                <button
                  key={idx}
                  type="button"
                  data-testid={`bw-opt-${idx}`}
                  className={`bw-quiz-opt ${answers[quizIdx] === idx ? 'is-picked' : ''}`}
                  onClick={() => {
                    const next = [...answers];
                    next[quizIdx] = idx;
                    setAnswers(next);
                  }}
                >
                  {opt}
                </button>
              ))}
            </div>

            {answers[quizIdx] !== undefined && (
              <button
                type="button"
                className="bw-btn"
                style={{ background: themeObj.accent }}
                data-testid="bw-next-q"
                onClick={() => {
                  if (quizIdx + 1 < quiz.length) {
                    setQuizIdx((i) => i + 1);
                  } else {
                    setStage('jar');
                  }
                }}
              >
                {quizIdx + 1 < quiz.length ? 'Next question →' : 'See Thank-You Jar →'}
              </button>
            )}
          </div>
        )}

        {stage === 'jar' && (
          <div className="bw-card" data-testid="bw-jar-stage">
            <div style={{ fontSize: 12, fontWeight: 800, color: themeObj.accent, marginBottom: 4 }}>
              Quiz Score: {score}/{quiz.length} Bestie Points ✨
            </div>
            <h2 style={{ fontFamily: 'Cormorant Garamond, Georgia, serif', fontSize: 28, margin: '0 0 6px' }}>
              The Thank-You Jar
            </h2>
            <p style={{ fontSize: 13, color: '#64748B', margin: '0 0 14px' }}>
              Tap the jar to pull out a note from {sender}.
            </p>

            <button
              type="button"
              data-testid="bw-jar-btn"
              onClick={() => setJarIdx((i) => (i + 1) % jarNotes.length)}
              style={{
                width: 112,
                height: 126,
                borderRadius: '18px 18px 26px 26px',
                border: `3px solid ${themeObj.accent}`,
                background: '#FFF5F9',
                cursor: 'pointer',
                fontSize: 38,
                margin: '0 auto 14px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              🫙
              <span style={{ fontSize: 11, fontWeight: 800, color: themeObj.accent }}>Tap jar</span>
            </button>

            {jarIdx >= 0 && (
              <div
                data-testid="bw-jar-note"
                style={{
                  background: '#FFF8FB',
                  border: '1px dashed #F472B6',
                  borderRadius: 14,
                  padding: 14,
                  fontSize: 14,
                  fontWeight: 600,
                  marginBottom: 16,
                }}
              >
                &ldquo;{jarNotes[jarIdx]}&rdquo;
              </div>
            )}

            <button
              type="button"
              className="bw-btn"
              style={{ background: themeObj.accent }}
              data-testid="bw-to-hug"
              onClick={() => setStage('hug')}
            >
              <Sparkles size={15} /> Final Hug →
            </button>
          </div>
        )}

        {stage === 'hug' && (
          <div className="bw-card" data-testid="bw-hug-stage">
            <Heart size={34} color={themeObj.accent} fill={themeObj.accent} style={{ marginBottom: 8 }} />
            <h2 style={{ fontFamily: 'Cormorant Garamond, Georgia, serif', fontSize: 30, margin: '0 0 8px' }}>
              Sending a Giant Bestie Hug!
            </h2>
            <p style={{ fontSize: 14, lineHeight: 1.6, color: '#475569', margin: '0 0 16px' }}>
              {data.closingMessage || BESTIEWORLD_DEFAULT_DATA.closingMessage}
            </p>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="bw-btn"
                style={{ background: themeObj.accent }}
                data-testid="bw-send-hug"
                onClick={() => setHugCount((c) => c + 1)}
              >
                🤗 Send Hug Back ({hugCount})
              </button>
              <button
                type="button"
                className="bw-btn is-ghost"
                data-testid="bw-replay"
                onClick={resetAll}
              >
                <RotateCcw size={14} /> Replay
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
