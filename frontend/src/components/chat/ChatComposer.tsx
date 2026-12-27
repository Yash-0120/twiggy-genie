import { ArrowUp, Mic, Sparkles, Square } from "lucide-react";

import type { FormEvent } from "react";

interface ChatComposerProps {
  message: string;
  onMessageChange: (message: string) => void;
  onSend: () => void;
  onStop: () => void;
  isLoading?: boolean;
}

export default function ChatComposer({
  message,
  onMessageChange,
  onSend,
  onStop,
  isLoading = false,
}: ChatComposerProps) {
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!message.trim() || isLoading) return;

    onSend();
  }

  return (
    <div className="mx-auto w-full max-w-3xl px-4 pb-5 sm:px-6">
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-border bg-white p-3 shadow-card transition-colors focus-within:border-primary"
      >
        <textarea
          value={message}
          onChange={(event) => onMessageChange(event.target.value)}
          onKeyDown={(event) => {
            if (
              event.key === "Enter" &&
              !event.shiftKey &&
              !event.nativeEvent.isComposing
            ) {
              event.preventDefault();

              if (message.trim() && !isLoading) {
                onSend();
              }
            }
          }}
          placeholder={
            isLoading
              ? "Genie is preparing your response..."
              : "Ask Genie anything about food..."
          }
          aria-label="Message Genie"
          rows={2}
          maxLength={4000}
          disabled={isLoading}
          className="w-full resize-none bg-transparent px-2 py-2 text-sm outline-none placeholder:text-gray-400"
        />

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              type="button"
              disabled
              title="Voice ordering coming soon"
              aria-label="Voice ordering coming soon"
              className="cursor-not-allowed rounded-xl p-2.5 text-gray-400"
            >
              <Mic size={21} />
            </button>

            <span className="hidden items-center gap-1.5 text-xs text-text-secondary sm:flex">
              <Sparkles size={15} className="text-primary" />
              Genie AI
            </span>
          </div>

          <div className="flex items-center gap-3">
            {message.length > 3500 && (
              <span className="text-xs text-text-secondary">
                {message.length}/4000
              </span>
            )}

            {isLoading ? (
              <button
                type="button"
                onClick={onStop}
                aria-label="Stop generation"
                title="Stop generation"
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-dark text-white transition-colors hover:bg-primary"
              >
                <Square size={17} fill="currentColor" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={!message.trim()}
                aria-label="Send message"
                className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-white transition-colors hover:bg-primary-dark disabled:cursor-not-allowed disabled:bg-gray-200 disabled:text-gray-400"
              >
                <ArrowUp size={21} />
              </button>
            )}
          </div>
        </div>
      </form>

      <p className="mt-3 text-center text-[11px] text-text-secondary">
        Powered by Gemini AI & Model Context Protocol. Orders require your
        confirmation.
      </p>
    </div>
  );
}
