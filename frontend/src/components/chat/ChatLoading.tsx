import { motion } from "motion/react";

export default function ChatLoading() {
  return (
    <div
      role="status"
      aria-label="Genie is thinking"
      className="flex items-center gap-3 py-3"
    >
      <div aria-hidden="true" className="flex items-center gap-1.5">
        {[0, 1, 2].map((index) => (
          <motion.span
            key={index}
            className="h-2 w-2 rounded-full bg-primary"
            animate={{
              opacity: [0.4, 1, 0.4],
            }}
            transition={{
              duration: 1.2,
              repeat: Infinity,
              delay: index * 0.2,
            }}
          />
        ))}
      </div>

      <span className="text-sm text-text-secondary">Genie is thinking...</span>
    </div>
  );
}
