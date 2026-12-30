import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Bot, Send, Sparkles, Volume2, X } from 'lucide-react';
import { useLocalStorage } from '../hooks/useLocalStorage';

interface Citation {
  source?: string;
  section?: string;
  title?: string;
  start_line?: number;
  end_line?: number;
}

interface JarvisMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  citations?: Citation[];
}

const initialMessage: JarvisMessage = {
  id: 'jarvis-welcome',
  role: 'assistant',
  content:
    "Hi, I'm JARVIS. Ask me about Tech Elite Indian Award 2027, robotics, AI, or training. How can I help you today?"
};

function formatCitation(citation: Citation, index: number) {
  const title = citation.title || citation.section || 'JARVIS knowledge source';
  const details: string[] = [];
  if (citation.source) details.push(citation.source);
  if (typeof citation.start_line === 'number' && typeof citation.end_line === 'number') {
    details.push(`lines ${citation.start_line}-${citation.end_line}`);
  }
  return `[${index + 1}] ${title}${details.length ? ` (${details.join(', ')})` : ''}`;
}

export function JarvisChatWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<JarvisMessage[]>([initialMessage]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoice, setSelectedVoice] = useLocalStorage<string>('jarvis-voice-name', '');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  useEffect(() => {
    if (!('speechSynthesis' in window)) return;
    const updateVoices = () => setVoices(window.speechSynthesis.getVoices());
    updateVoices();
    window.speechSynthesis.onvoiceschanged = updateVoices;
    return () => {
      window.speechSynthesis.onvoiceschanged = null;
    };
  }, []);

  const speak = (text: string) => {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text.replace(/\s+/g, ' ').trim());
    const voice = voices.find((item) => item.name === selectedVoice);
    if (voice) utterance.voice = voice;
    window.speechSynthesis.speak(utterance);
  };

  const sendMessage = async (event: FormEvent) => {
    event.preventDefault();
    const question = input.trim();
    if (!question || isLoading) return;

    setMessages((previous) => [
      ...previous,
      { id: crypto.randomUUID(), role: 'user', content: question }
    ]);
    setInput('');
    setIsLoading(true);

    try {
      const response = await fetch('/api/jarvis', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question })
      });
      const data = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(data?.error || `API ${response.status}`);
      }
      if (!data || typeof data.answer !== 'string' || !data.answer.trim()) {
        throw new Error('No answer returned');
      }

      setMessages((previous) => [
        ...previous,
        {
          id: crypto.randomUUID(),
          role: 'assistant',
          content: data.answer,
          citations: Array.isArray(data.citations) ? data.citations : []
        }
      ]);
    } catch {
      setMessages((previous) => [
        ...previous,
        {
          id: crypto.randomUUID(),
          role: 'assistant',
          content: 'JARVIS is temporarily unavailable. Please try again later.'
        }
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed right-3 bottom-24 sm:right-4 sm:bottom-6 z-[60] flex flex-col items-end gap-3 pointer-events-none">
      <AnimatePresence>
        {isOpen && (
          <motion.section
            initial={{ opacity: 0, y: 16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.97 }}
            className="pointer-events-auto w-[min(92vw,380px)] h-[min(70vh,560px)] flex flex-col overflow-hidden rounded-2xl border border-cyan-500/40 bg-slate-950/95 text-slate-100 shadow-2xl backdrop-blur-xl"
            aria-label="JARVIS chatbot"
          >
            <header className="flex items-center justify-between gap-2 border-b border-slate-800 bg-slate-900/80 px-3 py-2">
              <div className="flex items-center gap-2 min-w-0">
                <div className="rounded-xl bg-cyan-500/15 p-2 text-cyan-300">
                  <Bot className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold text-white">JARVIS</p>
                  <p className="flex items-center gap-1 text-[10px] text-cyan-300">
                    <Sparkles className="h-3 w-3" /> Training & Q&amp;A
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <select
                  value={selectedVoice}
                  onChange={(event) => setSelectedVoice(event.target.value)}
                  className="max-w-[110px] rounded-lg border border-slate-700 bg-slate-900 px-1.5 py-1 text-[10px] text-slate-300"
                  aria-label="JARVIS voice"
                  title="Select JARVIS voice"
                >
                  <option value="">System voice</option>
                  {voices.map((voice) => (
                    <option key={voice.name} value={voice.name}>
                      {voice.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
                  aria-label="Close JARVIS chatbot"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </header>

            <div className="flex-1 space-y-3 overflow-y-auto p-3">
              {messages.map((message) => (
                <div
                  key={message.id}
                  className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-3 py-2 text-sm leading-relaxed ${
                      message.role === 'user'
                        ? 'bg-cyan-600 text-white'
                        : 'bg-slate-900 text-slate-100 border border-slate-800'
                    }`}
                  >
                    <p className="whitespace-pre-wrap">{message.content}</p>
                    {message.role === 'assistant' && (
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => speak(message.content)}
                          className="inline-flex items-center gap-1 text-[10px] text-cyan-300 hover:text-cyan-200"
                          aria-label="Read JARVIS answer aloud"
                        >
                          <Volume2 className="h-3.5 w-3.5" /> Speak
                        </button>
                      </div>
                    )}
                    {message.citations && message.citations.length > 0 && (
                      <div className="mt-2 border-t border-slate-800 pt-2 text-[10px] text-slate-400">
                        <p className="mb-1 font-semibold text-slate-300">Sources:</p>
                        <ul className="space-y-1">
                          {message.citations.map((citation, index) => (
                            <li key={`${message.id}-citation-${index}`}>
                              {formatCitation(citation, index)}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                </div>
              ))}
              {isLoading && (
                <div className="flex justify-start">
                  <div className="rounded-2xl border border-slate-800 bg-slate-900 px-3 py-2 text-xs text-cyan-300">
                    JARVIS is thinking...
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            <form onSubmit={sendMessage} className="border-t border-slate-800 bg-slate-900/80 p-2">
              <div className="flex items-center gap-2">
                <input
                  value={input}
                  onChange={(event) => setInput(event.target.value)}
                  placeholder="Ask JARVIS a question..."
                  className="min-w-0 flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
                  aria-label="JARVIS question"
                />
                <button
                  type="submit"
                  disabled={isLoading || !input.trim()}
                  className="rounded-xl bg-cyan-500 p-2 text-black transition-colors hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-50"
                  aria-label="Send JARVIS question"
                >
                  <Send className="h-4 w-4" />
                </button>
              </div>
            </form>
          </motion.section>
        )}
      </AnimatePresence>

      <motion.button
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        animate={{ y: [0, -6, 0] }}
        transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
        className="pointer-events-auto relative flex h-14 w-14 items-center justify-center rounded-full border border-cyan-400/60 bg-gradient-to-br from-cyan-500 via-blue-600 to-purple-600 text-white shadow-[0_0_28px_rgba(34,211,238,0.45)]"
        aria-label={isOpen ? 'Close JARVIS chatbot' : 'Open JARVIS chatbot'}
        title="Open JARVIS chatbot"
      >
        <span className="absolute inset-0 animate-ping rounded-full bg-cyan-400/20" />
        {isOpen ? <X className="relative h-6 w-6" /> : <Bot className="relative h-7 w-7" />}
      </motion.button>
    </div>
  );
}
