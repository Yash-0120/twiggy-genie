import { useEffect, useRef, useState } from "react";

import { ArrowDown } from "lucide-react";

import ChatMessage from "./ChatMessage";

import type { ChatMessage as ChatMessageType } from "../../types/chat.types";

interface ChatMessageListProps {
  messages: ChatMessageType[];
  isStreaming: boolean;
}

export default function ChatMessageList({
  messages,
  isStreaming,
}: ChatMessageListProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  const bottomRef = useRef<HTMLDivElement>(null);

  const shouldAutoScroll = useRef(true);

  const [showScrollButton, setShowScrollButton] = useState(false);

  function handleScroll() {
    const container = containerRef.current;

    if (!container) return;

    const distanceFromBottom =
      container.scrollHeight - container.scrollTop - container.clientHeight;

    const isNearBottom = distanceFromBottom < 120;

    shouldAutoScroll.current = isNearBottom;

    setShowScrollButton(!isNearBottom);
  }

  function scrollToBottom() {
    shouldAutoScroll.current = true;

    setShowScrollButton(false);

    bottomRef.current?.scrollIntoView({
      behavior: "instant",
      block: "end",
    });
  }

  useEffect(() => {
    if (shouldAutoScroll.current) {
      bottomRef.current?.scrollIntoView({
        behavior: "instant",
        block: "end",
      });
    }
  }, [messages, isStreaming]);

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div
        ref={containerRef}
        onScroll={handleScroll}
        className="min-h-0 flex-1 overflow-y-auto"
      >
        <div
          role="log"
          aria-label="Conversation with Genie"
          aria-live="off"
          className="mx-auto flex w-full max-w-3xl flex-col gap-7 px-4 py-6 sm:px-6"
        >
          {messages.map((message) => (
            <ChatMessage key={message.id} message={message} />
          ))}

          <div ref={bottomRef} aria-hidden="true" className="h-px" />
        </div>
      </div>

      {showScrollButton && (
        <button
          type="button"
          onClick={scrollToBottom}
          aria-label="Scroll to latest message"
          className="absolute bottom-4 left-1/2 flex h-10 w-10 -translate-x-1/2 items-center justify-center rounded-full border border-border bg-white text-primary shadow-card transition-colors hover:bg-primary-light"
        >
          <ArrowDown size={20} />
        </button>
      )}
    </div>
  );
}
