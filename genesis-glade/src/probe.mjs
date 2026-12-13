import { day, model, fault } from './brain.mjs'
// No resident context, client prompt, model selection or provider response text.
export async function probe(ai) {
  const runs = []
  for (const name of [model, '@cf/openai/gpt-oss-20b']) {
    const sample = { model: name, at: Date.now() }
    runs.push(sample)
    try {
      const body = await ai.run(name, {
        messages: [{ role: 'user', content: 'Reply only with OK.' }],
        max_tokens: 48,
        ...(name === model
          ? { chat_template_kwargs: { enable_thinking: false } }
          : {}),
      })
      sample.accepted = true
      sample.reply = !!(body?.response || body?.choices?.[0]?.message?.content)
      const u = body?.usage
      if (
        Number.isSafeInteger(u?.prompt_tokens) &&
        Number.isSafeInteger(u?.completion_tokens)
      ) {
        sample.tokens = [u.prompt_tokens, u.completion_tokens]
      }
      if (sample.reply) break
    } catch (e) {
      const msg = String(e?.message || '')
      Object.assign(sample, {
        accepted: false,
        code: msg.match(/\b[1-9]\d{3}\b/)?.[0],
        kind: fault(e),
        neurons: /neurons/i.test(msg),
        daily: /daily|per day/i.test(msg),
        upgrade: /upgrade|paid plan/i.test(msg),
        limit: /exceed|limit/i.test(msg),
      })
    }
  }
  return { day: day(Date.now()), runs }
}
