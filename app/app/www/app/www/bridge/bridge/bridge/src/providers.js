// Mỗi provider tạo một "phiên chat" giữ lịch sử theo đúng định dạng riêng của nó.
// send(input) nhận { text } hoặc { results: [{id, name, output, isError}] }
// và trả về { text, calls: [{id, name, args}] }.

async function post(url, headers, body, signal) {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...headers },
      body: JSON.stringify(body),
      signal: AbortSignal.any([signal, AbortSignal.timeout(300_000)].filter(Boolean)),
    });
    if (res.ok) return res.json();
    const detail = (await res.text()).slice(0, 500);
    if (attempt >= 2 || ![429, 500, 502, 503, 529].includes(res.status)) {
      throw new Error(`API ${res.status}: ${detail}`);
    }
    await new Promise((r) => setTimeout(r, 2000 * 2 ** attempt));
  }
}

const parseArgs = (s) => {
  try { return JSON.parse(s || '{}'); } catch { return { __invalid: s }; }
};

// Bỏ các khoá JSON Schema mà một số API không chấp nhận
export function cleanSchema(s) {
  if (Array.isArray(s)) return s.map(cleanSchema);
  if (!s || typeof s !== 'object') return s;
  return Object.fromEntries(
    Object.entries(s)
      .filter(([k]) => !['$schema', 'additionalProperties'].includes(k))
      .map(([k, v]) => [k, cleanSchema(v)]),
  );
}

function claude({ key, model, system, tools, signal }) {
  const messages = [];
  return async (input) => {
    messages.push({
      role: 'user',
      content: input.results
        ? input.results.map((r) => ({
            type: 'tool_result', tool_use_id: r.id, content: r.output, is_error: r.isError,
          }))
        : input.text,
    });
    const data = await post(
      'https://api.anthropic.com/v1/messages',
      { 'x-api-key': key, 'anthropic-version': '2023-06-01' },
      {
        model, system, max_tokens: 16000, messages,
        tools: tools.map((t) => ({ name: t.name, description: t.description, input_schema: t.schema })),
      },
      signal,
    );
    if (data.stop_reason === 'max_tokens') throw new Error('Claude bị cắt do quá dài, hãy chia nhỏ yêu cầu.');
    messages.push({ role: 'assistant', content: data.content });
    return {
      text: data.content.filter((b) => b.type === 'text').map((b) => b.text).join('\n'),
      calls: data.content.filter((b) => b.type === 'tool_use')
        .map((b) => ({ id: b.id, name: b.name, args: b.input })),
    };
  };
}

// OpenAI: model mới yêu cầu Responses API để gọi tool
function openai({ key, model, system, tools, signal }) {
  const items = [];
  return async (input) => {
    if (input.results) {
      items.push(...input.results.map((r) => ({ type: 'function_call_output', call_id: r.id, output: r.output })));
    } else {
      items.push({ role: 'user', content: input.text });
    }
    const data = await post(
      'https://api.openai.com/v1/responses',
      { authorization: `Bearer ${key}` },
      {
        model, instructions: system, input: items, store: false,
        include: ['reasoning.encrypted_content'],
        tools: tools.map((t) => ({
          type: 'function', name: t.name, description: t.description, parameters: t.schema, strict: false,
        })),
      },
      signal,
    );
    items.push(...data.output);
    return {
      text: data.output.filter((o) => o.type === 'message')
        .flatMap((o) => o.content).map((c) => c.text || '').join('\n'),
      calls: data.output.filter((o) => o.type === 'function_call')
        .map((o) => ({ id: o.call_id, name: o.name, args: parseArgs(o.arguments) })),
    };
  };
}

// Gemini qua endpoint tương thích OpenAI. Giữ nguyên message trả về để không mất thought_signature.
function gemini({ key, model, system, tools, signal }) {
  const messages = [{ role: 'system', content: system }];
  return async (input) => {
    if (input.results) {
      messages.push(...input.results.map((r) => ({ role: 'tool', tool_call_id: r.id, content: r.output })));
    } else {
      messages.push({ role: 'user', content: input.text });
    }
    const data = await post(
      'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
      { authorization: `Bearer ${key}` },
      {
        model, messages,
        tools: tools.map((t) => ({
          type: 'function',
          function: { name: t.name, description: t.description, parameters: cleanSchema(t.schema) },
        })),
      },
      signal,
    );
    const msg = data.choices?.[0]?.message;
    if (!msg) throw new Error('Gemini không trả về nội dung.');
    messages.push(msg);
    return {
      text: msg.content || '',
      calls: (msg.tool_calls || []).map((c) => ({
        id: c.id, name: c.function.name, args: parseArgs(c.function.arguments),
      })),
    };
  };
}

export const PROVIDERS = {
  claude: { create: claude, keyEnv: 'ANTHROPIC_API_KEY', modelEnv: 'CLAUDE_MODEL', model: 'claude-sonnet-5-6' },
  chatgpt: { create: openai, keyEnv: 'OPENAI_API_KEY', modelEnv: 'OPENAI_MODEL', model: 'gpt-6.2-sol' },
  gemini: { create: gemini, keyEnv: 'GEMINI_API_KEY', modelEnv: 'GEMINI_MODEL', model: 'gemini-3.8-flash' },
};
