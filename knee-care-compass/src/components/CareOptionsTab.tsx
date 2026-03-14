import { ArrowRight } from "lucide-react";

interface NextStep {
  title: string;
  description: string;
  type: "doctor" | "physio" | "imaging" | "rest" | "emergency";
}

const typeIcons: Record<NextStep["type"], string> = {
  doctor: "🩺",
  physio: "🏃",
  imaging: "📷",
  rest: "🛏️",
  emergency: "🚨",
};

interface CareOptionsTabProps {
  steps: NextStep[];
  immediateCare: string[];
}

export function CareOptionsTab({ steps, immediateCare }: CareOptionsTabProps) {
  return (
    <div className="space-y-6">
      {immediateCare.length > 0 && (
        <div>
          <h3 className="text-xs font-medium text-muted-foreground tracking-wide uppercase mb-3">
            Immediate Care
          </h3>
          <ul className="space-y-2">
            {immediateCare.map((item, i) => (
              <li key={i} className="flex items-start gap-3 p-4 border border-border rounded-lg shadow-clinical bg-card">
                <ArrowRight className="w-4 h-4 mt-0.5 text-primary shrink-0" />
                <span className="text-sm text-card-foreground leading-relaxed">{item}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {steps.length > 0 && (
        <div>
          <h3 className="text-xs font-medium text-muted-foreground tracking-wide uppercase mb-3">
            Next Steps
          </h3>
          <div className="space-y-3">
            {steps.map((step, i) => (
              <div
                key={i}
                className="flex items-start gap-4 p-4 border border-border rounded-lg shadow-clinical bg-card"
              >
                <span className="text-lg shrink-0" role="img">{typeIcons[step.type]}</span>
                <div>
                  <p className="text-sm font-medium text-card-foreground">{step.title}</p>
                  <p className="text-xs text-muted-foreground mt-1 leading-relaxed">{step.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
