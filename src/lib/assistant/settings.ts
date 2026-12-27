export interface AssistantSettings {
  enabled: boolean;
  name: string;
  welcome: string;
}

export const DEFAULT_ASSISTANT: AssistantSettings = {
  enabled: true,
  name: "Support assistant",
  welcome:
    "Hi! I explain how the app works and help when something goes wrong. What do you need? If I can't solve it, I'll send it to our team.",
};

/** The names and greetings that came with the app earlier. */
const OLD_NAMES = ["Aurelia Assistant"];
const OLD_WELCOMES = [
  "Hi! What do you need help with? Tell me your question or problem. If I can't solve it, I'll send it to the team for you.",
  "Hi! Tell me what to do, like \"Dentist on 5 January at 4\" or \"What do I have tomorrow?\". You can also ask me for help with the app.",
];

/** Keeps what the admin wrote, and renews what came with the app. */
export function currentSettings<T extends { name: string; welcome: string }>(settings: T): T {
  return {
    ...settings,
    ...(OLD_NAMES.includes(settings.name) ? { name: DEFAULT_ASSISTANT.name } : {}),
    ...(OLD_WELCOMES.includes(settings.welcome) ? { welcome: DEFAULT_ASSISTANT.welcome } : {}),
  };
}

/** The first buttons of the main assistant. */
export const DO_CHOICES = ["What do I have today?", "Add a task", "What did I miss?", "What can you do?"];

/** The first buttons of a support chat. */
export const START_CHOICES = [
  "Something isn't working",
  "Payment or Pro",
  "How do I use something?",
  "I have an idea",
  "Talk to a person",
];
/** Support offers this when it is asked to do the work itself. */
export const OPEN_MAIN = "Open the main assistant";
