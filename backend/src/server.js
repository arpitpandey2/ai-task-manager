import { createApp } from './app.js';
import { loadConfig } from './config.js';

const config = loadConfig();
createApp(config).listen(config.port, () => {
  console.log(`API ready on http://localhost:${config.port}  (docs: /api/docs)`);
  console.log(config.llm.apiKey ? `LLM: ${config.llm.model}` : 'LLM: no key set, using the rule-based planner');
});
