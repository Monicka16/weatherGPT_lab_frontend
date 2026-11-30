import React, { useMemo, useState, useEffect } from 'react';
import { Bot, Volume2, VolumeX, ThumbsUp, ThumbsDown } from 'lucide-react';
import { marked } from 'marked';
import DOMPurify from 'dompurify';
import { speak, stopSpeaking, speechSupported } from '../../utils/speech';
import { submitFeedback, Rating } from '../../services/feedback';
import { useAuth } from '../../context/AuthContext';

// Replies are model output (and may quote text from external feeds), so they are never
// inserted as raw HTML: DOMPurify removes scripts, event handlers and javascript: links.
DOMPurify.addHook('afterSanitizeAttributes', (node) => {
  if (node.tagName === 'A') {
    node.setAttribute('target', '_blank');
    node.setAttribute('rel', 'noopener noreferrer');
  }
});

export interface ChatMessageProps {
  /** BCP-47 tag from the language selector, used to pick the read-aloud voice. */
  speechLang?: string;
  conversationId?: string;
  message: {
    id?: string;
    role: 'user' | 'assistant';
    content: string;
    timestamp?: string;
  };
}

export const ChatMessage: React.FC<ChatMessageProps> = ({
  message,
  speechLang = 'en-US',
  conversationId,
}) => {
  const isUser = message.role === 'user';
  const { user } = useAuth();
  const [speaking, setSpeaking] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [rating, setRating] = useState<Rating | null>(null);
  const [askReason, setAskReason] = useState(false);
  const [reason, setReason] = useState('');

  // Only real assistant replies (they have an id) get actions; the welcome text does not.
  const showActions = !isUser && !!message.id;

  // Stop speaking if this message leaves the screen.
  useEffect(() => () => { if (speaking) stopSpeaking(); }, [speaking]);

  const onSpeak = async () => {
    setNote(null);
    if (speaking) {
      stopSpeaking();
      setSpeaking(false);
      return;
    }
    setSpeaking(true);
    const result = await speak(message.content, speechLang, () => setSpeaking(false));
    if (result === 'no_voice') {
      setSpeaking(false);
      setNote('No voice for this language is installed on this device.');
    } else if (result === 'unsupported') {
      setSpeaking(false);
      setNote('Read-aloud is not supported in this browser.');
    }
  };

  const sendRating = async (r: Rating, why?: string) => {
    if (!user || !message.id) {
      setNote('Sign in to leave feedback.');
      return;
    }
    setRating(r);
    const res = await submitFeedback({
      userId: user.id,
      conversationId: conversationId || '',
      messageId: message.id,
      rating: r,
      reason: why,
    });
    if (!res.ok) setNote(`Could not save feedback: ${res.error || 'unknown error'}`);
  };

  const onThumb = (r: Rating) => {
    setNote(null);
    sendRating(r);
    setAskReason(true);
  };

  const onSubmitReason = () => {
    if (rating && reason.trim()) sendRating(rating, reason);
    setAskReason(false);
  };

  // Render markdown string safely into clean HTML tags
  const renderedContent = useMemo(() => {
    if (isUser) return message.content;
    try {
      return DOMPurify.sanitize(marked.parse(message.content) as string);
    } catch {
      return DOMPurify.sanitize(message.content);
    }
  }, [message.content, isUser]);

  return (
    <div className={`flex gap-3 ${isUser ? 'justify-end' : 'justify-start'} my-2`}>
      {/* Bot Icon Badge */}
      {!isUser && (
        <div className="w-9 h-9 rounded-xl bg-accentPrimary flex items-center justify-center flex-shrink-0 text-white mt-1 transition-colors">
          <Bot className="w-5 h-5" />
        </div>
      )}

      <div className={`flex flex-col max-w-[80%] ${isUser ? 'items-end' : 'items-start'}`}>
        <div
          className={`rounded-2xl px-5 py-4 text-sm shadow-sm transition-colors ${
            isUser
              ? 'bg-accentPrimary text-white rounded-br-sm'
              : 'bg-bgSurface text-textPrimary border border-borderSubtle rounded-tl-sm'
          }`}
        >
          {isUser ? (
            <p className="whitespace-pre-wrap break-words leading-relaxed">{message.content}</p>
          ) : (
            <div
              className="prose prose-slate dark:prose-invert max-w-none text-sm leading-relaxed space-y-2 break-words"
              dangerouslySetInnerHTML={{ __html: renderedContent }}
            />
          )}
        </div>

        {showActions && (
          <div className="flex flex-col gap-1 mt-1 px-1">
            <div className="flex items-center gap-1 text-textMuted">
              {speechSupported() && (
                <button
                  type="button"
                  onClick={onSpeak}
                  className="p-1.5 rounded-md hover:bg-bgElevated hover:text-textPrimary transition-colors"
                  title={speaking ? 'Stop reading' : 'Read aloud'}
                  aria-label={speaking ? 'Stop reading' : 'Read aloud'}
                >
                  {speaking ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                </button>
              )}
              <button
                type="button"
                onClick={() => onThumb(1)}
                className={`p-1.5 rounded-md hover:bg-bgElevated transition-colors ${rating === 1 ? 'text-accentPrimary' : 'hover:text-textPrimary'}`}
                title="Helpful"
                aria-label="Helpful"
                aria-pressed={rating === 1}
              >
                <ThumbsUp className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onThumb(-1)}
                className={`p-1.5 rounded-md hover:bg-bgElevated transition-colors ${rating === -1 ? 'text-rose-500' : 'hover:text-textPrimary'}`}
                title="Not helpful"
                aria-label="Not helpful"
                aria-pressed={rating === -1}
              >
                <ThumbsDown className="w-4 h-4" />
              </button>
            </div>
            {askReason && (
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={reason}
                  maxLength={500}
                  onChange={(e) => setReason(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') onSubmitReason(); }}
                  placeholder="Why? (optional)"
                  className="text-xs bg-bgSurface border border-borderDefault rounded-lg px-2 py-1 outline-none text-textPrimary"
                />
                <button type="button" onClick={onSubmitReason} className="text-xs text-accentPrimary">
                  Send
                </button>
              </div>
            )}
            {note && <span className="text-[11px] text-textMuted">{note}</span>}
          </div>
        )}

        {message.timestamp && (
          <span className="text-[11px] tabular-nums text-textMuted mt-1 px-1 transition-colors">
            {message.timestamp}
          </span>
        )}
      </div>
    </div>
  );
};