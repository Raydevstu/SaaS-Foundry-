// Typecheck-only spike against installed @opencode/client@2.6.3.
// The options-argument shapes below are UNDER TEST:
// if tsc rejects them, record the ACTUAL signatures from the installed .d.ts
// in docs/06-opencode-runtime.md and fix the adapter — never loosen types.
import { OpenCode } from '@opencode/client'

const client = OpenCode.make({
  baseUrl: 'http://127.0.0.1:4096',
  headers: { authorization: 'Bearer x' },
})

export async function spike(signal: AbortSignal) {
  const session = await client.session.create({
    location: { directory: 'C:/tmp/ws' },
  })
  const res = await client.session.prompt({ sessionID: session.id, text: 'ping' }, { signal })
  for await (const ev of client.event.subscribe({})) {
    void ev
    break
  }
  return res
}
