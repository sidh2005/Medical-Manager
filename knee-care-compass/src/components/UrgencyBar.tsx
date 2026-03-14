import { motion } from "framer-motion";

type Urgency = "routine" | "soon" | "urgent" | "emergency";

const urgencyConfig: Record<Urgency, { label: string; color: string; bgClass: string }> = {
  routine: { label: "ROUTINE", color: "var(--urgency-routine)", bgClass: "bg-urgency-routine" },
  soon: { label: "SOON", color: "var(--urgency-soon)", bgClass: "bg-urgency-soon" },
  urgent: { label: "URGENT", color: "var(--urgency-urgent)", bgClass: "bg-urgency-urgent" },
  emergency: { label: "EMERGENCY", color: "var(--urgency-emergency)", bgClass: "bg-urgency-emergency" },
};

interface UrgencyBarProps {
  urgency: Urgency;
}

export function UrgencyBar({ urgency }: UrgencyBarProps) {
  const config = urgencyConfig[urgency];

  return (
    <motion.div
      className={`w-full h-10 ${config.bgClass} flex items-center justify-center rounded-lg animate-urgency-pulse`}
      initial={{ scaleX: 0, opacity: 0 }}
      animate={{ scaleX: 1, opacity: 1 }}
      transition={{ type: "spring", stiffness: 300, damping: 20 }}
      style={{ transformOrigin: "left" }}
    >
      <span className="text-xs font-semibold tracking-[0.15em] text-primary-foreground font-mono-data">
        {config.label}
      </span>
    </motion.div>
  );
}
