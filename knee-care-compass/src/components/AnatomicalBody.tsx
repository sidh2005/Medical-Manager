import { motion } from "framer-motion";

interface JointPoint {
  id: string;
  label: string;
  cx: number;
  cy: number;
  active: boolean;
}

interface AnatomicalBodyProps {
  selectedJoint: string | null;
  onSelectJoint: (id: string) => void;
}

const joints: JointPoint[] = [
  { id: "left-knee", label: "Left Knee", cx: 138, cy: 340, active: true },
  { id: "right-knee", label: "Right Knee", cx: 182, cy: 340, active: true },
  // Inactive joints — clickable but show "coming soon"
  { id: "left-shoulder", label: "Left Shoulder", cx: 120, cy: 130, active: false },
  { id: "right-shoulder", label: "Right Shoulder", cx: 200, cy: 130, active: false },
  { id: "left-elbow", label: "Left Elbow", cx: 100, cy: 195, active: false },
  { id: "right-elbow", label: "Right Elbow", cx: 220, cy: 195, active: false },
  { id: "left-wrist", label: "Left Wrist", cx: 88, cy: 260, active: false },
  { id: "right-wrist", label: "Right Wrist", cx: 232, cy: 260, active: false },
  { id: "left-hip", label: "Left Hip", cx: 142, cy: 260, active: false },
  { id: "right-hip", label: "Right Hip", cx: 178, cy: 260, active: false },
  { id: "left-ankle", label: "Left Ankle", cx: 135, cy: 430, active: false },
  { id: "right-ankle", label: "Right Ankle", cx: 185, cy: 430, active: false },
  { id: "neck", label: "Neck", cx: 160, cy: 110, active: false },
  { id: "lower-back", label: "Lower Back", cx: 160, cy: 230, active: false },
];

export function AnatomicalBody({ selectedJoint, onSelectJoint }: AnatomicalBodyProps) {
  return (
    <div className="flex flex-col items-center gap-4">
      <h2 className="text-sm font-medium text-muted-foreground tracking-wide uppercase">
        Select Joint
      </h2>
      <svg viewBox="0 0 320 480" className="w-full max-w-[280px] h-auto">
        {/* Body silhouette */}
        <g fill="hsl(var(--surface))" stroke="hsl(var(--border))" strokeWidth="1.5">
          {/* Head */}
          <ellipse cx="160" cy="60" rx="28" ry="32" />
          {/* Neck */}
          <rect x="150" y="88" width="20" height="22" rx="4" />
          {/* Torso */}
          <path d="M120 110 Q115 115 115 130 L110 200 Q110 215 115 230 L125 270 Q130 275 142 275 L178 275 Q190 275 195 270 L205 230 Q210 215 210 200 L205 130 Q205 115 200 110 Z" />
          {/* Left arm */}
          <path d="M120 130 Q110 135 105 155 L95 195 Q90 210 88 230 L85 260 Q84 268 88 270 L92 270 Q96 268 97 260 L102 220 Q105 210 108 200" fill="hsl(var(--surface))" />
          {/* Right arm */}
          <path d="M200 130 Q210 135 215 155 L225 195 Q230 210 232 230 L235 260 Q236 268 232 270 L228 270 Q224 268 223 260 L218 220 Q215 210 212 200" fill="hsl(var(--surface))" />
          {/* Left leg */}
          <path d="M130 275 Q128 290 130 310 L132 340 Q133 355 132 370 L130 420 Q129 435 132 445 L130 460 Q129 468 133 470 L140 470 Q144 468 143 460 L142 440" fill="hsl(var(--surface))" />
          {/* Right leg */}
          <path d="M190 275 Q192 290 190 310 L188 340 Q187 355 188 370 L190 420 Q191 435 188 445 L190 460 Q191 468 187 470 L180 470 Q176 468 177 460 L178 440" fill="hsl(var(--surface))" />
        </g>

        {/* Joint points */}
        {joints.map((joint) => {
          const isSelected = selectedJoint === joint.id;
          const isKnee = joint.active;

          return (
            <g key={joint.id} className="cursor-pointer" onClick={() => onSelectJoint(joint.id)}>
              {/* Ping animation for active knees */}
              {isKnee && !isSelected && (
                <circle
                  cx={joint.cx}
                  cy={joint.cy}
                  r="8"
                  fill="hsl(var(--clinical-blue))"
                  opacity="0.3"
                  className="animate-ping-joint"
                />
              )}
              {/* Selected ring */}
              {isSelected && (
                <motion.circle
                  cx={joint.cx}
                  cy={joint.cy}
                  r="14"
                  fill="none"
                  stroke="hsl(var(--clinical-blue))"
                  strokeWidth="2"
                  initial={{ scale: 0.5, opacity: 0 }}
                  animate={{ scale: 1, opacity: 0.3 }}
                  transition={{ type: "spring", stiffness: 300, damping: 20 }}
                />
              )}
              {/* Joint dot */}
              <motion.circle
                cx={joint.cx}
                cy={joint.cy}
                r={isSelected ? "8" : "6"}
                fill={
                  isSelected
                    ? "hsl(var(--clinical-blue))"
                    : isKnee
                    ? "hsl(var(--clinical-blue) / 0.7)"
                    : "hsl(var(--muted-foreground) / 0.3)"
                }
                whileHover={{ scale: 1.3 }}
                transition={{ duration: 0.15, ease: [0.2, 0, 0, 1] }}
              />
              {/* Label on hover/select */}
              {isSelected && (
                <motion.text
                  x={joint.cx}
                  y={joint.cy - 18}
                  textAnchor="middle"
                  fill="hsl(var(--foreground))"
                  fontSize="10"
                  fontWeight="500"
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                >
                  {joint.label}
                </motion.text>
              )}
            </g>
          );
        })}
      </svg>
      {selectedJoint && !joints.find(j => j.id === selectedJoint)?.active && (
        <p className="text-xs text-muted-foreground font-mono-data">
          Coming soon — only knee assessment available
        </p>
      )}
    </div>
  );
}
