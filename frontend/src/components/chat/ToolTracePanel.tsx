import { useState } from "react";

import {
  Activity,
  Search,
  Utensils,
  ShoppingCart,
  ShoppingBag,
  ClipboardCheck,
  CreditCard,
  Truck,
  XCircle,
  CheckCircle2,
  Loader2,
  ChevronDown,
  ChevronUp,
} from "lucide-react";

import type { LucideIcon } from "lucide-react";

import type { McpToolName, ToolTrace } from "../../types/chat.types";

interface ToolTracePanelProps {
  traces: ToolTrace[];
  isStreaming: boolean;
}

interface ToolDisplay {
  label: string;
  icon: LucideIcon;
}

const toolDisplay: Record<McpToolName, ToolDisplay> = {
  search_restaurants: {
    label: "Searching restaurants and dishes",
    icon: Search,
  },

  get_menu: {
    label: "Checking restaurant menu",
    icon: Utensils,
  },

  add_to_cart: {
    label: "Updating your cart",
    icon: ShoppingCart,
  },

  view_cart: {
    label: "Checking your cart",
    icon: ShoppingBag,
  },

  preview_order: {
    label: "Preparing order preview",
    icon: ClipboardCheck,
  },

  place_order: {
    label: "Placing confirmed order",
    icon: CreditCard,
  },

  track_order: {
    label: "Checking order status",
    icon: Truck,
  },

  cancel_order: {
    label: "Cancelling order",
    icon: XCircle,
  },
};

function formatDuration(durationMs?: number) {
  if (
    durationMs === undefined ||
    !Number.isFinite(durationMs) ||
    durationMs < 0
  ) {
    return "";
  }

  if (durationMs < 1000) {
    return `${Math.round(durationMs)} ms`;
  }

  return `${(durationMs / 1000).toFixed(1)} s`;
}

export default function ToolTracePanel({
  traces,
  isStreaming,
}: ToolTracePanelProps) {
  const [expanded, setExpanded] = useState(true);

  if (traces.length === 0) {
    return null;
  }

  const completedCount = traces.filter(
    (trace) => trace.status === "completed",
  ).length;

  const failedCount = traces.filter(
    (trace) => trace.status === "failed",
  ).length;

  const runningCount = traces.filter(
    (trace) => trace.status === "started",
  ).length;

  const isRunning = isStreaming && runningCount > 0;

  return (
    <section className="mb-4 overflow-hidden rounded-xl border border-border bg-background">
      {/* Panel header */}
      <button
        type="button"
        onClick={() => setExpanded(!expanded)}
        aria-expanded={expanded}
        className="flex w-full items-center gap-2.5 px-3 py-3 text-left transition-colors hover:bg-primary-light/40"
      >
        <Activity size={18} className="shrink-0 text-primary" />

        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-text-primary">
            MCP tool activity
          </p>

          <p className="mt-0.5 text-[11px] text-text-secondary">
            {completedCount}/{traces.length} completed
            {failedCount > 0 && ` · ${failedCount} failed`}
            {isRunning && " · Running"}
          </p>
        </div>

        {isRunning && (
          <Loader2 size={16} className="animate-spin text-primary" />
        )}

        {expanded ? (
          <ChevronUp size={16} className="text-text-secondary" />
        ) : (
          <ChevronDown size={16} className="text-text-secondary" />
        )}
      </button>

      {/* Tool execution list */}
      {expanded && (
        <div className="space-y-2 border-t border-border px-3 py-3">
          {traces.map((trace, index) => {
            const display = toolDisplay[trace.toolName] ?? {
              label: "Executing tool",
              icon: Activity,
            };

            const ToolIcon = display.icon;

            const duration = formatDuration(trace.durationMs);

            return (
              <div
                key={`${trace.toolName}-${index}`}
                className="flex items-center gap-3 rounded-lg border border-border bg-white px-3 py-2.5"
              >
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary-light text-primary">
                  <ToolIcon size={16} />
                </div>

                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-text-primary">
                    {display.label}
                  </p>

                  <p className="mt-0.5 wrap-break-word font-mono text-[10px] text-text-secondary">
                    {trace.toolName}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {duration && (
                    <span className="text-[10px] text-text-secondary">
                      {duration}
                    </span>
                  )}

                  {trace.status === "completed" && (
                    <CheckCircle2
                      size={17}
                      className="text-success"
                      aria-label="Completed"
                    />
                  )}

                  {trace.status === "failed" && (
                    <XCircle
                      size={17}
                      className="text-danger"
                      aria-label="Failed"
                    />
                  )}

                  {trace.status === "started" && isStreaming && (
                    <Loader2
                      size={17}
                      className="animate-spin text-primary"
                      aria-label="Running"
                    />
                  )}

                  {trace.status === "started" && !isStreaming && (
                    <span className="text-[10px] text-text-secondary">
                      Unconfirmed
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
