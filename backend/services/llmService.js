const axios = require('axios');

/**
 * llmService — thin, stateless wrapper around the local Ollama HTTP API.
 *
 * Configuration (all from environment variables):
 *   OLLAMA_URL         Base URL of the Ollama server  (default: http://localhost:11434)
 *   OLLAMA_MODEL       Model tag to use               (default: talfyn-qwen)
 *   OLLAMA_NUM_CTX     Context window size             (default: 4096)
 *   OLLAMA_NUM_PREDICT Max tokens to generate          (default: 512)
 *
 * All exported functions throw on HTTP / network errors so callers can catch
 * and escalate accordingly.
 */

const OLLAMA_URL   = process.env.OLLAMA_URL        || 'http://localhost:11434';
const OLLAMA_MODEL = process.env.OLLAMA_MODEL       || 'talfyn-qwen';
const NUM_CTX      = parseInt(process.env.OLLAMA_NUM_CTX     || '4096', 10);
const NUM_PREDICT  = parseInt(process.env.OLLAMA_NUM_PREDICT || '512',  10);

/**
 * Send a plain text prompt and return the generated response string.
 *
 * @param {string} prompt
 * @param {Object} [opts]       - Optional overrides: { model, num_ctx, num_predict, temperature }
 * @returns {Promise<string>}   - The LLM's text response
 */
async function generate(prompt, opts = {}) {
  const body = {
    model:       opts.model       || OLLAMA_MODEL,
    prompt,
    stream:      false,
    options: {
      num_ctx:      opts.num_ctx      || NUM_CTX,
      num_predict:  opts.num_predict  || NUM_PREDICT,
      temperature:  opts.temperature  ?? 0.2
    }
  };

  const response = await axios.post(`${OLLAMA_URL}/api/generate`, body, {
    timeout: 120_000  // 2-minute timeout for longer extractions
  });

  return response.data.response || '';
}

/**
 * Send a chat-style messages array and return the assistant's reply string.
 * Useful when building multi-turn reasoning chains inside agents.
 *
 * @param {Array<{role: string, content: string}>} messages
 * @param {Object} [opts]
 * @returns {Promise<string>}
 */
async function chat(messages, opts = {}) {
  const body = {
    model:    opts.model || OLLAMA_MODEL,
    messages,
    stream:   false,
    options: {
      num_ctx:     opts.num_ctx     || NUM_CTX,
      num_predict: opts.num_predict || NUM_PREDICT,
      temperature: opts.temperature ?? 0.2
    }
  };

  const response = await axios.post(`${OLLAMA_URL}/api/chat`, body, {
    timeout: 120_000
  });

  return response.data.message?.content || '';
}

/**
 * Generate and parse a JSON response from the LLM.
 * Wraps `generate` and attempts JSON.parse; returns null on parse failure.
 *
 * @param {string} prompt       - Should instruct the model to respond with raw JSON only
 * @param {Object} [opts]
 * @returns {Promise<Object|null>}
 */
async function generateJSON(prompt, opts = {}) {
  const raw = await generate(prompt, { ...opts, temperature: 0.1 });

  // Strip any markdown code-fence that Qwen might emit
  const cleaned = raw
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/,       '')
    .replace(/\s*```$/,       '')
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch {
    console.warn('[llmService] JSON parse failed. Raw output:', raw.slice(0, 300));
    return null;
  }
}

/**
 * Quick health check — returns true if Ollama is reachable and the
 * configured model is available.
 *
 * @returns {Promise<boolean>}
 */
async function isHealthy() {
  try {
    const res = await axios.get(`${OLLAMA_URL}/api/tags`, { timeout: 5_000 });
    const models = (res.data.models || []).map(m => m.name);
    return models.some(name => name.startsWith(OLLAMA_MODEL.split(':')[0]));
  } catch {
    return false;
  }
}

module.exports = { generate, chat, generateJSON, isHealthy, OLLAMA_MODEL, OLLAMA_URL };
