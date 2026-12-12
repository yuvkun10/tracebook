import test from 'node:test'
import assert from 'node:assert/strict'
import { collection, rank, questions, evaluate, chunks, extract } from './engine.mjs'
import { answer } from './cookbook.mjs'
test('summary adds vocabulary and the answer comes from the document', () => {
  const q = questions[0][0],
    hits = rank(collection, q)
  assert.equal(hits[0].id, 'refund')
  assert.ok(hits[0].text.includes(extract(hits, q)[0].quote))
  const [before, after] = evaluate(collection, 32, 8, 3)
  assert.ok(after.hit > before.hit)
  assert.equal(rank(collection, 'zigzag').length, 0)
})
test('overlap advances and the final word is retained', () => {
  const c = chunks(collection, 16, 8)
  assert.equal(c[1].offset, 8)
  assert.ok(c.at(-1).body.endsWith('details.'))
  assert.throws(() => chunks(collection, 8, 8))
})
test('generation only runs with evidence and labels invented references', async () => {
  const mock = async () => ({ ok: true, json: async () => ({ message: { content: 'Example [7]' } }) })
  assert.equal((await answer('refund', collection, 'test', mock)).citationNumbersValid, false)
  assert.deepEqual(await answer('zigzag', collection, 'test', mock), { evidence: [] })
})
import { runs } from './runs.mjs'
test('each generated answer has the same evidence as the default lab', () => {
  assert.equal(runs.length, questions.length)
  for (const run of runs) {
    assert.deepEqual(
      run.evidence,
      rank(collection, run.question)
        .slice(0, 3)
        .map(({ title, body }) => ({ title, body })),
    )
    assert.ok(run.answer.length > 0)
  }
})

test('quoted evidence cannot continue outside the retrieved window', () => {
  const document = {
    id: 'tram',
    title: 'Transit',
    summary: 'Transit',
    text: 'The tram stops here and then continues to Docklands.',
  }
  const results = rank([document], 'tram', 0, 4, 0)
  assert.equal(extract(results, 'tram')[0].quote, 'The tram stops here')
  for (const [q] of questions) {
    const rows = rank(collection, q, 2, 16, 0)
    for (const x of extract(rows, q)) assert.ok(rows[x.index - 1].body.includes(x.quote))
  }
})
test('a custom benchmark distinguishes misses from a hit on an imported document', () => {
  const docs = [
    ...collection,
    { id: 'tram', title: 'Transit', summary: 'Trams', text: 'Take the tram to Docklands.' },
  ]
  for (const score of evaluate(docs, 32, 8, 3, [
    ['Docklands', 'tram'],
    ['unfindable', 'tram'],
  ])) {
    assert.equal(score.hit, 0.5)
    assert.equal(score.mrr, 0.5)
    assert.deepEqual(
      score.trials.map((t) => t.position),
      [1, 0],
    )
  }
})
