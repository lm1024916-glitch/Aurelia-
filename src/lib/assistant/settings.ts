export interface AssistantSettings {
  enabled: boolean;
  name: string;
  welcome: string;
}

export const DEFAULT_ASSISTANT: AssistantSettings = {
  enabled: true,
  name: "Aurelia Assistant",
  welcome:
    "Hi! Tell me what to do, like \"Dentist on 5 January at 4\" or \"What do I have tomorrow?\". You can also ask me for help with the app.",
};

/** The first greeting, from before the assistant could change tasks. */
const FIRST_WELCOME =
  "Hi! What do you need help with? Tell me your question or problem. If I can't solve it, I'll send it to the team for you.";

/** Keeps a greeting that the admin wrote, and renews the one that came with the app. */
export function currentWelcome<T extends { welcome: string }>(settings: T): T {
  return settings.welcome === FIRST_WELCOME
    ? { ...settings, welcome: DEFAULT_ASSISTANT.welcome }
    : settings;
}

/** The first buttons of a support chat. */
export const START_CHOICES = [
  "Something isn't working",
  "Payment or Pro",
  "How do I use something?",
  "I have an idea",
  "Talk to a person",
];
