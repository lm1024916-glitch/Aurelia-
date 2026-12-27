import React from "react";
import type { VoiceState } from "@/lib/assistant/useVoice";

/** The main assistant's face: a small living light in the colours of the theme. */
export function AssistantOrb({ size, state = "off" }: { size: number; state?: VoiceState }) {
  return (
    <span className="orb" data-state={state} style={{ width: size, height: size }} aria-hidden="true">
      <span className="orb-glow" />
      <span className="orb-ball">
        <span className="orb-swirl" />
        <span className="orb-swirl orb-swirl-2" />
        <span className="orb-shine" />
      </span>
    </span>
  );
}
