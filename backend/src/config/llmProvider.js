import OpenAI from 'openai';

function pickFirst(...values) {
  for (const value of values) {
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return '';
}

/**
 * Build OpenAI client + model for a specific agent.
 *
 * @param {object} options
 * @param {string} options.agentName e.g. "dunner" | "taskelangelo" | "nexus" | "assistant"
 * @param {string} options.openaiModelEnv e.g. "OPENAI_DUNNER_MODEL"
 * @param {string} options.defaultOpenAIModel e.g. "gpt-5"
 * @returns {{ provider: 'openai', client: any, model: string }}
 */
export function createAgentLLMClient({
  agentName,
  openaiModelEnv,
  defaultOpenAIModel,
}) {
  const apiKey = pickFirst(process.env.OPENAI_API_KEY);
  if (!apiKey) {
    throw new Error(`[${agentName}] OPENAI_API_KEY não configurada`);
  }

  const model = pickFirst(
    process.env[openaiModelEnv],
    process.env.OPENAI_DEFAULT_MODEL,
    defaultOpenAIModel,
  );
  if (!model) {
    throw new Error(`[${agentName}] Modelo OpenAI não definido. Configure ${openaiModelEnv}`);
  }

  const baseURL = pickFirst(process.env.OPENAI_BASE_URL);
  const organization = pickFirst(process.env.OPENAI_ORGANIZATION);
  const project = pickFirst(process.env.OPENAI_PROJECT);
  const client = new OpenAI({
    apiKey,
    ...(baseURL ? { baseURL } : {}),
    ...(organization ? { organization } : {}),
    ...(project ? { project } : {}),
  });

  return { provider: 'openai', client, model };
}
