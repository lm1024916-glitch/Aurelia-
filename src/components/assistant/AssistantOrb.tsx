import React from "react";
import type { VoiceState } from "@/lib/assistant/useVoice";

/** The main assistant's face: a small living light in the colours of the theme. `still` for the many small ones in a chat. */
export function AssistantOrb({ size, state = "off", still }: { size: number; state?: VoiceState; still?: boolean }) {
  return (
    <span className="orb" data-state={state} data-still={still || undefined} style={{ width: size, height: size }} aria-hidden="true">
      <span className="orb-glow" />
      <span className="orb-ball">
        <span className="orb-swirl" />
        <span className="orb-swirl orb-swirl-2" />
        <span className="orb-shine" />
      </span>
    </span>
  );
}
