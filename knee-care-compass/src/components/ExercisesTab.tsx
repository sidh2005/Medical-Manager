import { MoveRight } from "lucide-react";

interface ExercisesTabProps {
  exercises: string[];
}

export function ExercisesTab({ exercises }: ExercisesTabProps) {
  if (exercises.length === 0) {
    return (
      <p className="text-sm text-muted-foreground py-6 text-center">
        No exercises recommended at this time.
      </p>
    );
  }

  return (
    <ul className="space-y-3">
      {exercises.map((exercise, i) => (
        <li
          key={i}
          className="flex items-start gap-3 p-4 border border-border rounded-lg shadow-clinical bg-card"
        >
          <MoveRight className="w-4 h-4 mt-0.5 text-primary shrink-0" />
          <span className="text-sm text-card-foreground leading-relaxed">{exercise}</span>
        </li>
      ))}
    </ul>
  );
}
