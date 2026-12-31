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
