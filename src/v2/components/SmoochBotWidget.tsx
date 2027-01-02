import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { MessageCircle, Send, Sparkles, X } from 'lucide-react';
import { FAQ_CHATS } from '../data/catalog';

interface BotMessage {
  id: string;
  sender: 'bot' | 'user';
  text: string;
}

function getSmartReply(input: string): string {
  const q = input.toLowerCase();
  if (q.includes('price') || q.includes('cost') || q.includes('149') || q.includes('pay')) {
    return 'Every SmoochPage template is ₹149, paid once via Razorpay UPI. You can build and preview the entire gift free before paying.';
  }
  if (q.includes('link') || q.includes('paid') || q.includes('money') || q.includes('deduct')) {
    return "Don't pay again! Message us your UPI reference on WhatsApp (+91 97943 80288) and we'll send your private link right away.";
  }
  if (q.includes('birthday')) {
    return 'Our Birthday gift includes a live 3D cake, bow, balloons, letter & fireworks! Tap "Start Birthday Gift" below to preview it free.';
  }
  if (q.includes('new year') || q.includes('2027')) {
    return 'Our New Year 2027 gift has 25 playful stops—disco smash, Wrapped, 12-month path, sparkler Polaroid & fireworks! Try /newyear now.';
  }
  if (q.includes('live') || q.includes('expire') || q.includes('days')) {
    return 'Your private link stays live for 90 days and opens in any phone browser with no app or sign-up needed.';
  }
  if (q.includes('privacy') || q.includes('photo') || q.includes('safe') || q.includes('pin')) {
    return 'Only people with your private link (and optional PIN) can view your gift. We never list gifts publicly.';
  }
  return 'I can help with pricing (₹149), free previews, privacy, or missing links! Tap a quick question below or chat with us on WhatsApp (+91 97943 80288).';
}

export const SmoochBotWidget: React.FC = () => {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [askedIds, setAskedIds] = useState<string[]>([]);
  const [messages, setMessages] = useState<BotMessage[]>([
    {
      id: 'welcome',
      sender: 'bot',
      text: 'Hi! I’m Smooch AI ✨ Ask me anything before you pay, or tap a quick question below.',
    },
  ]);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
    }
  }, [messages, isTyping, open]);

  // Hide inside full-screen interactive builders & New Year 2027 player
  if (
    pathname.startsWith('/newyear') ||
    pathname.startsWith('/new-year-2027') ||
    pathname.startsWith('/birthday') ||
    pathname.startsWith('/girlfriend') ||
    pathname.startsWith('/friendship') ||
    pathname.startsWith('/anniversary') ||
    pathname.startsWith('/surprise') ||
    pathname.startsWith('/apology') ||
    pathname.startsWith('/puzzle')
  ) {
    return null;
  }

  const pushExchange = (question: string, answer: string, chipId?: string) => {
    if (isTyping) return;
    if (chipId) setAskedIds((prev) => [...prev, chipId]);
    setMessages((prev) => [...prev, { id: `u-${Date.now()}`, sender: 'user', text: question }]);
    setIsTyping(true);
    setTimeout(() => {
      setIsTyping(false);
      setMessages((prev) => [...prev, { id: `b-${Date.now()}`, sender: 'bot', text: answer }]);
    }, 600);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const text = input.trim();
    if (!text) return;
    setInput('');
    pushExchange(text, getSmartReply(text));
  };

  const remainingChips = FAQ_CHATS.filter((f) => !askedIds.includes(f.id)).slice(0, 5);

  return (
    <div id="faq" className="fixed bottom-5 right-5 z-50 flex flex-col items-end gap-3">
      {/* AI Bot Chat Panel */}
      {open && (
        <div className="w-[calc(100vw-2.5rem)] max-w-[368px] rounded-[24px] border border-[#F2DCE4] bg-white shadow-[0_24px_60px_-16px_rgba(46,20,32,0.34)] overflow-hidden flex flex-col max-h-[540px] anim-pop">
          {/* Header */}
          <div className="px-4 py-3.5 bg-gradient-to-r from-[#A8284E] to-[#BA385E] text-white flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <img
                src="/logo-small.webp"
                alt="Smooch AI"
                className="h-9 w-9 rounded-full bg-white p-1 object-contain"
              />
              <div>
                <div className="text-[14.5px] font-bold flex items-center gap-1.5 leading-tight">
                  Smooch AI <Sparkles className="h-3.5 w-3.5 text-[#FFE08A]" />
                </div>
                <div className="text-[11px] text-white/85">Quick answers · every gift ₹149</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close assistant"
              className="h-8 w-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Messages */}
          <div ref={scrollRef} className="flex-1 overflow-y-auto bg-[#FFF3F6]/55 px-4 py-4 space-y-2.5 min-h-[200px]">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex ${m.sender === 'user' ? 'justify-end' : 'justify-start'} anim-pop`}
              >
                <div
                  className={`max-w-[85%] rounded-[16px] px-3.5 py-2 text-[13.5px] leading-snug shadow-sm ${
                    m.sender === 'user'
                      ? 'bg-[#A8284E] text-white rounded-br-sm'
                      : 'bg-white text-[#3B1D2A] border border-[#F2DCE4] rounded-bl-sm'
                  }`}
                >
                  {m.text}
                </div>
              </div>
            ))}
            {isTyping && (
              <div className="flex justify-start">
                <div className="inline-flex items-center gap-1 rounded-[16px] bg-white border border-[#F2DCE4] px-3.5 py-2.5 shadow-sm">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#A8284E] anim-dot" />
                  <span className="h-1.5 w-1.5 rounded-full bg-[#A8284E] anim-dot" style={{ animationDelay: '0.16s' }} />
                  <span className="h-1.5 w-1.5 rounded-full bg-[#A8284E] anim-dot" style={{ animationDelay: '0.32s' }} />
                </div>
              </div>
            )}

            {/* Quick Prompt Chips */}
            {remainingChips.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-2">
                {remainingChips.map((chip) => (
                  <button
                    key={chip.id}
                    type="button"
                    onClick={() => pushExchange(chip.question, chip.answer, chip.id)}
                    className="rounded-full border border-[#F2DCE4] bg-white px-3 py-1.5 text-[12px] font-medium text-[#8B1F3F] hover:bg-[#FCE8EE] transition-colors cursor-pointer text-left"
                  >
                    {chip.question}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Quick Action Strip */}
          <div className="px-3.5 py-2 border-t border-[#F2DCE4] bg-white flex items-center gap-2 text-[11.5px]">
            <Link
              to="/birthday"
              onClick={() => setOpen(false)}
              className="rounded-full bg-[#FCE8EE] text-[#8B1F3F] font-semibold px-2.5 py-1 hover:brightness-95"
            >
              🎂 Start Birthday
            </Link>
            <Link
              to="/newyear"
              onClick={() => setOpen(false)}
              className="rounded-full bg-[#F3E8FF] text-[#6B21A8] font-semibold px-2.5 py-1 hover:brightness-95"
            >
              ✨ New Year 2027
            </Link>
            <a
              href="https://wa.me/919794380288"
              target="_blank"
              rel="noreferrer"
              className="ml-auto inline-flex items-center gap-1 text-[#1E6B4B] font-semibold hover:underline"
            >
              <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
            </a>
          </div>

          {/* Free-text AI Input */}
          <form onSubmit={handleSubmit} className="p-3 border-t border-[#F2DCE4] bg-white flex gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask anything before you pay..."
              className="flex-1 rounded-full border border-[#F2DCE4] bg-[#FFFBF7] px-3.5 py-2 text-[13.5px] focus:border-[#A8284E] focus:outline-none"
            />
            <button
              type="submit"
              aria-label="Send question"
              className="h-9 w-9 rounded-full bg-[#A8284E] hover:bg-[#8B1F3F] text-white flex items-center justify-center shrink-0 cursor-pointer"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      )}

      {/* WhatsApp chat, above the launcher. Hidden while the panel is open: the panel has its own link. */}
      {!open && (
        <a
          href="https://wa.me/919794380288"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Chat with us on WhatsApp"
          className="h-14 w-14 rounded-full border-2 border-white bg-[#25D366] text-white shadow-[0_12px_28px_-8px_rgba(18,140,74,0.55)] flex items-center justify-center transition-transform hover:scale-105"
        >
          <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="h-7 w-7">
            <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
          </svg>
        </a>
      )}

      {/* Floating Launcher Button + Bobbing Callout */}
      <div className="flex items-end gap-2.5">
        {!open && (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="cp-callout-bob hidden sm:inline-flex items-center gap-1.5 rounded-full border border-[#F2DCE4] bg-white px-3.5 py-2 text-[12.5px] font-semibold text-[#3B1D2A] shadow-[0_12px_26px_-10px_rgba(179,8,68,0.28)] hover:border-[#FFB6D4] cursor-pointer"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#A8284E]" />
            Ask Smooch AI · ₹149
          </button>
        )}
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-label={open ? 'Close Smooch AI' : 'Open Smooch AI assistant'}
          className="h-14 w-14 rounded-full border-2 border-white bg-[#FCE8EE] shadow-[0_12px_28px_-8px_rgba(212,11,82,0.48)] overflow-hidden p-1.5 flex items-center justify-center transition-transform hover:scale-105 cursor-pointer"
        >
          {open ? (
            <X className="h-6 w-6 text-[#A8284E]" />
          ) : (
            <img src="/logo-small.webp" alt="Smooch AI" className="h-full w-full object-contain" />
          )}
        </button>
      </div>
    </div>
  );
};
