import { TOPICS, type Topic } from "@/lib/assistant/knowledge";

/** An answer written by the admin. With a topic_id it replaces a built-in one. */
export interface TaughtAnswer {
  id: string;
  topic_id: string | null;
  question: string;
  examples: string;
  answer: string;
  enabled: boolean;
}

/** The built-in topics with the admin's changes on top. */
export function mergeTopics(taught: TaughtAnswer[]): Topic[] {
  const changed = new Map(taught.filter((t) => t.topic_id).map((t) => [t.topic_id, t]));
  const lines = (text: string) => text.split("\n").map((x) => x.trim()).filter(Boolean);
  return [
    ...TOPICS.flatMap((topic) => {
      const own = changed.get(topic.id);
      if (!own) return [topic];
      if (!own.enabled) return [];
      return [{ ...topic, title: own.question, answer: own.answer, examples: [...topic.examples, ...lines(own.examples)] }];
    }),
    ...taught
      .filter((t) => !t.topic_id && t.enabled)
      .map((t): Topic => ({
        id: t.id,
        title: t.question,
        category: "question",
        kind: "howto",
        examples: lines(t.examples),
        answer: t.answer,
        custom: true,
      })),
  ];
}
