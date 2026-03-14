import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { DoctorsTab } from "./DoctorsTab";
import { RedFlagsTab } from "./RedFlagsTab";
import { ExercisesTab } from "./ExercisesTab";
import { CareOptionsTab } from "./CareOptionsTab";

const tabs = [
  { id: "doctors", label: "Doctors Near Me" },
  { id: "redflags", label: "Red Flags" },
  { id: "exercises", label: "Exercises & Stretches" },
  { id: "care", label: "Care Options" },
] as const;

type TabId = (typeof tabs)[number]["id"];

interface AssessmentData {
  redFlags: string[];
  immediateCare: string[];
  nextSteps: { title: string; description: string; type: "doctor" | "physio" | "imaging" | "rest" | "emergency" }[];
  possibleCauses: { label: string; likelihood: "high" | "moderate" | "low"; note: string }[];
}

interface AssessmentTabsProps {
  data: AssessmentData;
  places: {
    name: string;
    address: string;
    phone: string;
    rating: string | number;
    openNow: boolean | null;
    mapsUrl: string | null;
    type: string;
  }[];
}

export function AssessmentTabs({ data, places }: AssessmentTabsProps) {
  const [activeTab, setActiveTab] = useState<TabId>("doctors");

  return (
    <div>
      {/* Tab bar */}
      <div className="flex border-b border-border">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`relative px-4 py-3 text-sm transition-clinical ${
              activeTab === tab.id
                ? "text-primary font-medium"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {tab.label}
            {activeTab === tab.id && (
              <motion.div
                layoutId="tab-indicator"
                className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary"
                transition={{ type: "spring", stiffness: 400, damping: 30 }}
              />
            )}
          </button>
        ))}
      </div>

      {/* Tab content */}
      <div className="pt-6">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ x: 20, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: -20, opacity: 0 }}
            transition={{ duration: 0.2, ease: [0.2, 0, 0, 1] }}
          >
            {activeTab === "doctors" && <DoctorsTab places={places} />}
            {activeTab === "redflags" && <RedFlagsTab flags={data.redFlags} />}
            {activeTab === "exercises" && <ExercisesTab exercises={[
              "Quad sets — Tighten thigh muscle, hold 5s, repeat 10x",
              "Straight leg raises — Lie flat, raise leg 6 inches, hold 5s",
              "Heel slides — Bend knee slowly by sliding heel toward body",
              "Wall sits — Lean against wall, slide down to 45°, hold 15s",
              "Calf stretches — Stand facing wall, extend one leg back, press heel down",
            ]} />}
            {activeTab === "care" && (
              <CareOptionsTab steps={data.nextSteps} immediateCare={data.immediateCare} />
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}
