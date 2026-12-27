import ChatFoodResults from "./ChatFoodResults";
import { Sparkles, UserRound, AlertCircle, Copy, Check } from "lucide-react";
import { useState } from "react";

import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

import { toast } from "sonner";

import ChatLoading from "./ChatLoading";

import ToolTracePanel from "./ToolTracePanel";

import type { ChatMessage as ChatMessageType } from "../../types/chat.types";

interface ChatMessageProps {
  message: ChatMessageType;
}

export default function ChatMessage({ message }: ChatMessageProps) {
  const [copied, setCopied] = useState(false);

  const isUser = message.role === "user";

  const isStreaming = message.status === "streaming";

  const isFailed = message.status === "failed";

  const isCancelled = message.status === "cancelled";

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(message.content);

      setCopied(true);

      toast.success("Message copied.");

      setTimeout(() => {
        setCopied(false);
      }, 2000);
    } catch {
      toast.error("Unable to copy message.");
    }
  }

  return (
    <article
      className={`flex w-full gap-3 ${
        isUser ? "flex-row-reverse" : "flex-row"
      }`}
    >
      {/* Avatar */}
      <div
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
          isUser ? "bg-gray-200 text-gray-600" : "bg-primary-light text-primary"
        }`}
      >
        {isUser ? <UserRound size={19} /> : <Sparkles size={19} />}
      </div>

      {/* Message content */}
      <div className={`min-w-0 ${isUser ? "max-w-[85%]" : "flex-1"}`}>
        {/* Sender */}
        <div
          className={`mb-2 flex items-center gap-2 ${
            isUser ? "justify-end" : ""
          }`}
        >
          <span className="text-xs font-semibold">
            {isUser ? "You" : "Genie AI"}
          </span>

          <span className="text-[10px] text-text-secondary">
            {new Date(message.createdAt).toLocaleTimeString("en-IN", {
              hour: "2-digit",
              minute: "2-digit",
            })}
          </span>
        </div>

        {/* User message */}
        {isUser ? (
          <div className="wrap-break-word whitespace-pre-wrap rounded-2xl rounded-tr-sm bg-primary px-4 py-3 text-sm leading-relaxed text-white">
            {message.content}
          </div>
        ) : (
          <div className="rounded-2xl rounded-tl-sm border border-border bg-white px-4 py-3 shadow-card sm:px-5">
            {/* Live MCP execution traces */}
            <ToolTracePanel
              traces={message.toolTraces}
              isStreaming={isStreaming}
            />

            {/* Loading state */}
            {isStreaming && !message.content && <ChatLoading />}

            {/* AI Markdown response */}
            {message.content && (
              <div className="genie-markdown wrap-break-word text-sm leading-relaxed">
                <ReactMarkdown
                  remarkPlugins={[remarkGfm]}
                  skipHtml
                  components={{
                    a: ({ children }) => (
                      <span className="text-primary underline">{children}</span>
                    ),

                    img: () => null,

                    table: ({ children }) => (
                      <div className="my-4 overflow-x-auto">
                        <table>{children}</table>
                      </div>
                    ),
                  }}
                >
                  {message.content}
                </ReactMarkdown>
                {/* Structured food search results */}

                {message.foodResults && message.status === "completed" && (
                  <ChatFoodResults results={message.foodResults} />
                )}

                {isStreaming && (
                  <span
                    aria-hidden="true"
                    className="ml-1 inline-block h-4 w-1 animate-pulse rounded-full bg-primary"
                  />
                )}
              </div>
            )}

            {/* Error state */}
            {isFailed && (
              <div
                role="alert"
                className="mt-3 flex items-start gap-2 rounded-xl bg-red-50 p-3 text-sm text-danger"
              >
                <AlertCircle size={18} className="mt-0.5 shrink-0" />

                <p>
                  {message.error || "Genie could not complete the response."}
                </p>
              </div>
            )}

            {/* Cancelled state */}
            {isCancelled && (
              <p className="mt-3 text-xs italic text-text-secondary">
                Response stopped.
              </p>
            )}

            {/* Message actions */}
            {message.status === "completed" && message.content && (
              <div className="mt-4 flex items-center justify-between border-t border-border pt-3">
                <button
                  type="button"
                  onClick={handleCopy}
                  aria-label="Copy response"
                  title="Copy response"
                  className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs text-text-secondary hover:bg-background hover:text-primary"
                >
                  {copied ? <Check size={15} /> : <Copy size={15} />}

                  {copied ? "Copied" : "Copy"}
                </button>

                {message.metrics && (
                  <span className="text-[10px] text-text-secondary">
                    {(message.metrics.durationMs / 1000).toFixed(1)}s ·{" "}
                    {message.metrics.toolCalls} tool calls
                  </span>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
