"use client";

import { ActivityRenderer } from "@/components/learning/activity-renderer";

// Sin `activityId`, la actividad no registra nada.
const block = { type: "gradient", initialX: 4, learningRate: 0.15, iterations: 6 };
const ignore = async () => ({});

export function LiveSimulator() {
  return <ActivityRenderer block={block} onEvent={ignore} />;
}
