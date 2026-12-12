export const collection = [
  [
    'payout',
    'Merchant settlements',
    'When a shop gets paid and when money reaches the bank.',
    'Card receipts settle in two business days. A settlement created after 5 pm Melbourne time moves to the next processing day. Weekends and Victorian public holidays are excluded. Check the settlement batch against the merchant statement using the batch reference.',
  ],
  [
    'refund',
    'Returning a purchase',
    'How long a customer waits for money back after a cancellation.',
    'Approved refunds reach the original card within five to ten business days. Keep the receipt until the credit appears. A processed refund cannot be redirected to another account. For a missing credit, provide the acquirer reference number to the issuing bank.',
  ],
  [
    'reversal',
    'Duplicate authorisations',
    'Pending charge showing twice and when a hold falls off.',
    'A pending authorisation reserves funds without capturing a payment. Uncaptured authorisations expire after seven calendar days. Two completed debits require a duplicate payment investigation. Check both transaction identifiers before issuing a refund.',
  ],
  [
    'dispute',
    'Evidence for disputes',
    'How to respond to a chargeback and which documents to send.',
    'A merchant must supply the receipt and signed delivery confirmation within fourteen calendar days of a dispute. The evidence bundle should include the order reference and a copy of the cancellation policy. Submit evidence through the dispute portal.',
  ],
  [
    'export',
    'Account exports',
    'Download statements and open spreadsheet files.',
    'Choose Reports, then select a date range and Export CSV. The export includes gross receipts, processing fees, refunds and net settlement in AUD. Exports use Melbourne time and are limited to ninety days per file.',
  ],
  [
    'match',
    'Reconciliation',
    'Matching a bank deposit to the ledger when totals differ.',
    'To reconcile a batch, subtract processing fees and refunds from captured sales. Compare the net amount with the bank deposit. If the figures differ, check for a chargeback included in the next settlement batch.',
  ],
  [
    'failure',
    'Failed transfer',
    'Why a payout bounced and when it is sent again.',
    'A rejected bank transfer puts settlement on hold. Confirm the BSB and account number with the account owner. A corrected transfer enters the next daily settlement run once the account has been verified.',
  ],
  [
    'contact',
    'Support hours',
    'Getting help from a person on weekends.',
    'The merchant support desk opens Monday to Friday from 8 am to 6 pm Melbourne time. Outside these hours, requests enter a queue for the next business day. Include the payment reference and omit full card details.',
  ],
].map(([id, title, summary, text]) => ({ id, title, summary, text }))
export const questions = [
  ['When will I get my money back?', 'refund'],
  ['Why is a pending charge showing twice?', 'reversal'],
  ['What evidence do I need for a dispute?', 'dispute'],
  ['How do I download a spreadsheet?', 'export'],
  ['How can I reconcile a batch?', 'match'],
  ['When does a shop get paid?', 'payout'],
  ['What if a payout bounced?', 'failure'],
  ['Can I get help on weekends?', 'contact'],
]
const stop = new Set(
  'a an when how where from i get can in into and are if do does have is on after to it for will what with my the why which of was we as me by at'.split(
    ' ',
  ),
)
export const tokens = (s) =>
  (s.toLowerCase().match(/[\p{L}\d]+/gu) || [])
    .filter((t) => !stop.has(t))
    .map((t) => t.replace(/([^s])s$/, '$1'))
export function chunks(docs, size = 32, overlap = 8) {
  if (!Number.isInteger(size) || !Number.isInteger(overlap) || overlap < 0 || size <= overlap)
    throw Error('Invalid overlap')
  return docs.flatMap((doc) => {
    const out = [],
      words = doc.text.trim().split(/\s+/)
    for (let i = 0; i < words.length; i += size - overlap) {
      out.push({ ...doc, offset: i, body: words.slice(i, i + size).join(' ') })
      if (i + size >= words.length) break
    }
    return out
  })
}
export function rank(docs, query, mode = 2, size = 32, overlap = 8) {
  const q = [...new Set(tokens(query))],
    all = chunks(docs, size, overlap)
  const index = all.map((c) => tokens([c.body, c.title, mode && !c.offset ? c.summary : ''].join(' ')))
  const mean = index.reduce((n, v) => n + v.length, 0) / index.length || 1
  const idf = q.map((t) =>
    Math.log((index.length + 1) / (0.5 + index.filter((v) => v.includes(t)).length)),
  )
  const ranked = all
    .map((c, i) => {
      const v = index[i]
      const bm = q.reduce((n, t, j) => {
        const f = v.filter((w) => t === w).length
        return n + (idf[j] * f * 2.2) / (f + 1.2 * (0.25 + (0.75 * v.length) / mean))
      }, 0)
      return { ...c, bm, score: bm }
    })
    .filter((c) => c.bm > 0)
    .sort((a, b) => b.bm - a.bm)
  // Reorder a bounded shortlist using evidence in the passage itself.
  if (mode === 2) {
    const top = ranked.splice(0, 12)
    for (const c of top) {
      const words = tokens(c.body)
      c.score +=
        q.filter((t) => words.includes(t)).length * 0.85 +
        q.slice(1).filter((t, i) => words.join(' ').includes(q[i] + ' ' + t)).length * 1.4
    }
    return [...top.sort((a, b) => b.score - a.score), ...ranked]
  }
  return ranked
}
export function evaluate(docs, size, overlap, k, cases = questions) {
  return [0, 1, 2].map((mode) => {
    const trials = cases.map(([query, id]) => {
      const hits = [...new Set(rank(docs, query, mode, size, overlap).map((h) => h.id))].slice(0, k)
      return { query, id, position: hits.indexOf(id) + 1, hits }
    })
    return {
      trials,
      hit: trials.filter((t) => t.position).length / trials.length,
      mrr: trials.reduce((s, t) => s + (t.position ? 1 / t.position : 0), 0) / trials.length,
    }
  })
}
export function extract(results, query) {
  const terms = new Set(tokens(query))
  const segments = new Intl.Segmenter('en-AU', { granularity: 'sentence' })
  for (const [i, r] of results.entries()) {
    // A title or summary match can retrieve a passage with no matching words.
    // Never complete a partial sentence using text outside that passage.
    const candidates = [...segments.segment(r.body)].map(({ segment }) => {
      const matches = new Set(tokens(segment).filter((t) => terms.has(t)))
      return { quote: segment.trim(), score: matches.size }
    })
    const best = candidates.sort((a, b) => b.score - a.score)[0]
    if (best?.score) return [{ quote: best.quote, index: i + 1 }]
  }
  return results.length ? [{ quote: results[0].body, index: 1 }] : []
}
