// Reads the "Signals for ..." lines out of the retrieved priority document, so the suggested
// priority always comes from the policy text and never from the model's own opinion.
export function suggestPriority(taskText, policyText) {
  const text = taskText.toLowerCase();
  for (const level of ['high', 'low']) {
    const line = policyText.match(new RegExp(`Signals for ${level} priority: (.+)\\.`));
    const signal = line?.[1].split(',').map((s) => s.trim()).find((s) => new RegExp(`\\b${s}`).test(text));
    if (signal) return { priority: level, reason: `the policy lists "${signal}" as a signal for ${level} priority` };
  }
  const fallback = policyText.match(/If no signal matches, start the task at (\w+) priority/);
  return fallback ? { priority: fallback[1], reason: `no signal in the policy matches, so it starts at ${fallback[1]}` } : null;
}
