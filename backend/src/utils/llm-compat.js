// Compat layer for OpenAI models that may require Responses API (input)
// instead of Chat Completions (messages).

/**
 * Extract plain text from OpenAI Responses API result.
 * Supports multiple response shapes defensively.
 */
export function extractResponseText(resp) {
    if (!resp) return '';
    if (typeof resp.output_text === 'string' && resp.output_text.trim()) return resp.output_text;

    // Common Responses shape: { output: [{ content: [{ type: 'output_text', text: '...' }, ...] }, ...] }
    const output = resp.output;
    if (Array.isArray(output)) {
        const parts = [];
        for (const item of output) {
            const content = item?.content;
            if (!Array.isArray(content)) continue;
            for (const c of content) {
                const t = c?.text || c?.output_text || c?.content;
                if (typeof t === 'string') parts.push(t);
                if (c?.type === 'output_text' && typeof c?.text === 'string') parts.push(c.text);
                if (c?.type === 'text' && typeof c?.text === 'string') parts.push(c.text);
                if (c?.type === 'text' && typeof c?.text?.value === 'string') parts.push(c.text.value);
            }
        }
        const joined = parts.join('\n').trim();
        if (joined) return joined;
    }

    // Fallback to chat completion shape
    const cc = resp?.choices?.[0]?.message?.content;
    return typeof cc === 'string' ? cc : '';
}

function looksLikeResponsesError(err) {
    const msg = String(err?.message || err || '').toLowerCase();
    return msg.includes("unsupported parameter: 'messages'") ||
        msg.includes('parameter has moved to') ||
        msg.includes('responses api') ||
        msg.includes('not a chat model') ||
        msg.includes('not supported in the v1/chat/completions endpoint') ||
        msg.includes('/v1/chat/completions endpoint');
}

function looksLikeMaxCompletionUnsupported(err) {
    const msg = String(err?.message || err || '');
    return msg.includes('max_completion_tokens') ||
        msg.includes('Unrecognized') ||
        msg.includes('unknown') ||
        msg.includes('Invalid') ||
        msg.includes('additional properties');
}

function looksLikeTemperatureUnsupported(err) {
    const msg = String(err?.message || err || '').toLowerCase();
    return (
        msg.includes('unsupported value') &&
        msg.includes('temperature')
    ) || (
        msg.includes('temperature') &&
        msg.includes('only the default') &&
        msg.includes('(1)')
    );
}

/**
 * Create text completion using OpenAI SDK, compatible with both
 * Chat Completions and Responses API.
 *
 * @param {object} args
 * @param {any} args.client OpenAI client (from openai sdk)
 * @param {string} args.deployment Model name (passed as `model`)
 * @param {Array<{role: string, content: string}>} args.messages
 * @param {number} args.maxOutputTokens
 * @param {number} args.temperature
 * @returns {Promise<{ text: string, raw: any, api: 'chat.completions' | 'responses' }>}
 */
export async function createLLMText({ client, deployment, messages, maxOutputTokens, temperature = 1.0 }) {
    const model = deployment;
    const requestedTemperature = Number.isFinite(Number(temperature)) ? Number(temperature) : 1.0;
    const fallbackTemperature = 1.0;

    // 1) Try Chat Completions (GPT-5 and some models accept max_completion_tokens)
    try {
        const raw = await client.chat.completions.create({
            model,
            messages,
            temperature: requestedTemperature,
            max_completion_tokens: maxOutputTokens
        });
        const text = raw?.choices?.[0]?.message?.content || '';
        return { text, raw, api: 'chat.completions' };
    } catch (err) {
        if (looksLikeTemperatureUnsupported(err) && requestedTemperature !== fallbackTemperature) {
            const raw = await client.chat.completions.create({
                model,
                messages,
                temperature: fallbackTemperature,
                max_completion_tokens: maxOutputTokens
            });
            const text = raw?.choices?.[0]?.message?.content || '';
            return { text, raw, api: 'chat.completions' };
        }

        // 1.1) If token param unsupported, retry with max_tokens
        if (looksLikeMaxCompletionUnsupported(err)) {
            try {
                const raw = await client.chat.completions.create({
                    model,
                    messages,
                    temperature: requestedTemperature,
                    max_tokens: maxOutputTokens
                });
                const text = raw?.choices?.[0]?.message?.content || '';
                return { text, raw, api: 'chat.completions' };
            } catch (retryErr) {
                if (looksLikeTemperatureUnsupported(retryErr) && requestedTemperature !== fallbackTemperature) {
                    try {
                        const raw = await client.chat.completions.create({
                            model,
                            messages,
                            temperature: fallbackTemperature,
                            max_tokens: maxOutputTokens
                        });
                        const text = raw?.choices?.[0]?.message?.content || '';
                        return { text, raw, api: 'chat.completions' };
                    } catch (retryWithFallbackTempErr) {
                        // continue to existing fallback checks below
                        if (looksLikeResponsesError(retryWithFallbackTempErr) && client?.responses?.create) {
                            const raw = await client.responses.create({
                                model,
                                input: messages,
                                temperature: fallbackTemperature,
                                max_output_tokens: maxOutputTokens
                            });
                            const text = extractResponseText(raw);
                            return { text, raw, api: 'responses' };
                        }
                        throw retryWithFallbackTempErr;
                    }
                }

                // Model may only support Responses API (e.g., codex variants)
                if (looksLikeResponsesError(retryErr) && client?.responses?.create) {
                    try {
                        const raw = await client.responses.create({
                            model,
                            input: messages,
                            temperature: requestedTemperature,
                            max_output_tokens: maxOutputTokens
                        });
                        const text = extractResponseText(raw);
                        return { text, raw, api: 'responses' };
                    } catch (responsesErr) {
                        if (looksLikeTemperatureUnsupported(responsesErr) && requestedTemperature !== fallbackTemperature) {
                            const raw = await client.responses.create({
                                model,
                                input: messages,
                                temperature: fallbackTemperature,
                                max_output_tokens: maxOutputTokens
                            });
                            const text = extractResponseText(raw);
                            return { text, raw, api: 'responses' };
                        }
                        throw responsesErr;
                    }
                }
                throw retryErr;
            }
        }

        // 2) Fallback to Responses API when messages param is rejected
        if (looksLikeResponsesError(err) && client?.responses?.create) {
            try {
                const raw = await client.responses.create({
                    model,
                    input: messages,
                    temperature: requestedTemperature,
                    max_output_tokens: maxOutputTokens
                });
                const text = extractResponseText(raw);
                return { text, raw, api: 'responses' };
            } catch (responsesErr) {
                if (looksLikeTemperatureUnsupported(responsesErr) && requestedTemperature !== fallbackTemperature) {
                    const raw = await client.responses.create({
                        model,
                        input: messages,
                        temperature: fallbackTemperature,
                        max_output_tokens: maxOutputTokens
                    });
                    const text = extractResponseText(raw);
                    return { text, raw, api: 'responses' };
                }
                throw responsesErr;
            }
        }

        throw err;
    }
}


