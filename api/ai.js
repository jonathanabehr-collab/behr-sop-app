import { isSignedIn } from './_lib/session.js'

const MODEL = 'claude-opus-4-6'
const MAX_TOKENS = 1000

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  try {
    // Without this check, anyone with the URL could spend the API budget.
    if (!isSignedIn(req)) return res.status(401).json({ error: 'Not signed in' })

    const { system, messages, max_tokens } = req.body || {}
    if (!Array.isArray(messages)) return res.status(400).json({ error: 'Invalid request' })

    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01',
      },
      // The model and the length limit are set here, not by the browser.
      body: JSON.stringify({
        model: MODEL,
        max_tokens: Math.min(Number(max_tokens) || MAX_TOKENS, MAX_TOKENS),
        messages,
        ...(typeof system === 'string' ? { system } : {}),
      }),
    })

    const data = await response.json()
    return res.status(response.status).json(data)
  } catch (err) {
    console.error('ai route failed', err)
    return res.status(500).json({ error: 'AI request failed' })
  }
}
