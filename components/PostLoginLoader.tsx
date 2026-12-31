import React from "react";
import { MonolithLoader } from "@/components/MonolithLogo";

// Shown between a session resolving to "authenticated" and Dashboard's data
// actually being ready — without it, Dashboard mounted immediately and every
// widget popped in its own "Loading..." state at a different moment.
export function PostLoginLoader() {
  return <MonolithLoader label="Loading workspace…" />;
}
