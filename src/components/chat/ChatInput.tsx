import React, { useState, useRef, useEffect } from 'react';
import { Mic, MicOff, Send } from 'lucide-react';

export interface ChatInputProps {
  onSendMessage: (message: string) => void;
  disabled?: boolean;
  initialValue?: string;
  language: string;
  onLanguageChange: (code: string) => void;
}

export const ChatInput: React.FC<ChatInputProps> = ({
  onSendMessage,
  disabled,
  initialValue = '',
  language,
  onLanguageChange,
}) => {
  const [input, setInput] = useState(initialValue);
  const [isListening, setIsListening] = useState<boolean>(false);
  const selectedLang = language;
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    if (initialValue) {
      setInput(initialValue);
    }
  }, [initialValue]);

  // Web Speech API initialization
  useEffect(() => {
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (SpeechRecognition) {
      const recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = true;

      recognition.onresult = (event: any) => {
        let transcript = '';
        for (let i = 0; i < event.results.length; i++) {
          transcript += event.results[i][0].transcript;
        }
        setInput(transcript);
      };

      recognition.onerror = (event: any) => {
        console.error('Speech recognition error:', event.error);
        setIsListening(false);
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
    }
  }, []);

  const toggleListening = () => {
    if (!recognitionRef.current) {
      alert('Speech recognition is not supported in this browser.');
      return;
    }

    if (isListening) {
      recognitionRef.current.stop();
      setIsListening(false);
    } else {
      recognitionRef.current.lang = selectedLang;
      recognitionRef.current.start();
      setIsListening(true);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || disabled) return;

    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
    }

    onSendMessage(input.trim());
    setInput('');
  };

  return (
    <div className="w-full flex flex-col gap-1">
      {/* Voice Language Selector */}
      <div className="flex justify-between items-center px-2">
        <span className="text-[10px] text-textMuted font-medium tracking-wider">
          {isListening && (
            <span className="text-red-500 dark:text-red-400 animate-pulse flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-red-500"></span>
              Listening...
            </span>
          )}
        </span>

        <select
          value={selectedLang}
          onChange={(e) => onLanguageChange(e.target.value)}
          className="text-[11px] bg-transparent text-textSecondary outline-none cursor-pointer hover:text-textPrimary transition-colors"
          title="Voice input and reply language"
          aria-label="Voice input and reply language"
        >
          <option value="en-US">English (US)</option>
          <option value="hi-IN">Hindi (हिन्दी)</option>
          <option value="ta-IN">Tamil (தமிழ்)</option>
          <option value="es-ES">Spanish (Español)</option>
          <option value="fr-FR">French (Français)</option>
        </select>
      </div>

      {/* Pill Input Container */}
      <form
        onSubmit={handleSubmit}
        className="flex items-center gap-2 bg-bgSurface border border-borderDefault rounded-2xl px-4 py-2 shadow-sm focus-within:border-accentPrimary transition-colors"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask WeatherLY anything..."
          disabled={disabled}
          className="flex-1 bg-transparent text-textPrimary placeholder-textMuted border-none outline-none text-sm py-1.5"
        />

        {/* Mic Button */}
        <button
          type="button"
          onClick={toggleListening}
          disabled={disabled}
          className={`p-2 rounded-full transition-colors ${
            isListening
              ? 'text-red-500 dark:text-red-400 animate-pulse bg-red-50 dark:bg-red-950/30'
              : 'text-textSecondary hover:text-textPrimary hover:bg-bgElevated'
          }`}
          title="Toggle Voice Input"
        >
          {isListening ? (
            <MicOff className="w-5 h-5" />
          ) : (
            <Mic className="w-5 h-5" />
          )}
        </button>

        {/* Send Button */}
        <button
          type="submit"
          disabled={disabled || !input.trim()}
          className="p-2.5 bg-accentPrimary hover:opacity-90 disabled:opacity-40 text-white rounded-full transition-colors"
        >
          <Send className="w-4 h-4 ml-0.5" />
        </button>
      </form>
    </div>
  );
};