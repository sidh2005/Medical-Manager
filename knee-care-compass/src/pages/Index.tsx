import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { AnatomicalBody } from "@/components/AnatomicalBody";
import { UrgencyBar } from "@/components/UrgencyBar";
import { AssessmentTabs } from "@/components/AssessmentTabs";

const Index = () => {
  const [selectedJoint, setSelectedJoint] = useState<string | null>(null);
  const [context, setContext] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [isAssessing, setIsAssessing] = useState(false);
  const [assessment, setAssessment] = useState<any>(null);   // ← stores Gemini result
  const [doctors, setDoctors] = useState<any[]>([]);         // ← stores Places result

  const isKneeSelected =
    selectedJoint === "left-knee" || selectedJoint === "right-knee";

  const handleSubmit = async () => {
    if (!context.trim() || !isKneeSelected) return;
    setIsAssessing(true);

    try {
      // 1. Call Gemini via your backend
      const assessRes = await fetch('/api/assess', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          side: selectedJoint === "left-knee" ? "left" : "right",
          context,
          mechanism: "",
          painLevel: 5,
        })
      });
      const result = await assessRes.json();
      setAssessment(result);

      // 2. Get doctors via your backend
      navigator.geolocation.getCurrentPosition(
        async ({ coords }) => {
          const doctorsRes = await fetch('/api/doctors', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              assessment: result,
              lat: coords.latitude,
              lng: coords.longitude,
            })
          });
          const nearbyDoctors = await doctorsRes.json();
          setDoctors(nearbyDoctors);
        },
        (err) => console.error("Geolocation denied:", err)
      );

      setSubmitted(true);
    } catch (err) {
      console.error("Assessment failed:", err);
    } finally {
      setIsAssessing(false);
    }
  };

  const handleJointSelect = (id: string) => {
    setSelectedJoint(id);
    setSubmitted(false);
    setAssessment(null);
    setDoctors([]);
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border">
        <div className="container max-w-6xl py-4 flex items-center justify-between">
          <div>
            <h1 className="text-lg font-semibold text-foreground tracking-tight">
              Knee Assessment Terminal
            </h1>
            <p className="text-xs text-muted-foreground mt-0.5">
              Orthopedic Diagnostic Interface
            </p>
          </div>
          <span className="text-xs font-mono-data text-muted-foreground border border-border rounded px-2 py-1">
            v1.0
          </span>
        </div>
      </header>

      <main className="container max-w-6xl py-12 space-y-12">
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-12">
          <div className="lg:col-span-3 flex justify-center">
            <AnatomicalBody
              selectedJoint={selectedJoint}
              onSelectJoint={handleJointSelect}
            />
          </div>

          <div className="lg:col-span-2 space-y-6">
            <div>
              <label className="block text-xs font-medium text-muted-foreground tracking-wide uppercase mb-2">
                Selected Joint
              </label>
              <p className="text-sm font-medium text-foreground">
                {selectedJoint
                  ? isKneeSelected
                    ? selectedJoint === "left-knee" ? "Left Knee" : "Right Knee"
                    : "Joint not yet supported"
                  : "None — click a joint on the model"}
              </p>
            </div>

            <div>
              <label
                htmlFor="context-input"
                className="block text-xs font-medium text-muted-foreground tracking-wide uppercase mb-2"
              >
                Context
              </label>
              <textarea
                id="context-input"
                value={context}
                onChange={(e) => setContext(e.target.value)}
                placeholder="Describe the mechanism of injury, symptoms, and pain level..."
                className="w-full h-40 p-4 text-sm bg-card border border-border rounded-lg resize-none shadow-[inset_0_1px_3px_rgba(0,0,0,0.06)] placeholder:text-muted-foreground/50 focus:outline-none focus:ring-2 focus:ring-ring focus:border-transparent transition-clinical leading-relaxed"
              />
            </div>

            <button
              onClick={handleSubmit}
              disabled={!isKneeSelected || !context.trim() || isAssessing}
              className="w-full py-3 px-6 text-sm font-medium bg-primary text-primary-foreground rounded-lg transition-clinical hover:opacity-90 active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed disabled:active:scale-100"
            >
              {isAssessing ? "Assessing..." : "Begin Assessment"}
            </button>
          </div>
        </div>

        {/* Results */}
        <AnimatePresence>
          {submitted && assessment && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, ease: [0.2, 0, 0, 1] }}
              className="space-y-8"
            >
              <UrgencyBar urgency={assessment.urgency} />

              <div className="border border-border rounded-lg p-6 shadow-clinical">
                <h2 className="text-xs font-medium text-muted-foreground tracking-wide uppercase mb-3">
                  Clinical Summary
                </h2>
                <p className="text-sm text-foreground leading-relaxed">
                  {assessment.summary}
                </p>

                <div className="mt-4 pt-4 border-t border-border">
                  <h3 className="text-xs font-medium text-muted-foreground tracking-wide uppercase mb-3">
                    Possible Causes
                  </h3>
                  <div className="space-y-2">
                    {assessment.possibleCauses.map((cause: any, i: number) => (
                      <div key={i} className="flex items-start justify-between gap-4">
                        <div className="flex-1">
                          <span className="text-sm font-medium text-foreground">{cause.label}</span>
                          <span className="text-xs text-muted-foreground ml-2">{cause.note}</span>
                        </div>
                        <span className={`text-xs font-mono-data shrink-0 px-2 py-0.5 rounded ${
                          cause.likelihood === "high"
                            ? "bg-primary/10 text-primary"
                            : cause.likelihood === "moderate"
                            ? "bg-urgency-soon/10 text-urgency-soon"
                            : "bg-muted text-muted-foreground"
                        }`}>
                          {cause.likelihood}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Pass the resolved data, not the function */}
              <AssessmentTabs data={assessment} places={doctors} />

              <p className="text-xs text-muted-foreground text-center leading-relaxed max-w-xl mx-auto">
                {assessment.disclaimer}
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
};

export default Index;