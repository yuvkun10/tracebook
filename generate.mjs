import { collection, rank, questions } from './engine.mjs'
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
const runs = questions.map(([question]) => {
  const results = rank(collection, question, 2, 32, 8).slice(0, 3)
  const evidence = results.map(({ title, body }) => ({ title, body }))
  return { question, evidence }
})
const input = runs.map((r) => JSON.stringify(r)).join('\n') + '\n'
const answers = execFileSync('swift', ['Generate.swift'], { input, encoding: 'utf8' })
  .trim()
  .split('\n')
  .map((line) => JSON.parse(line))
if (answers.length !== runs.length) throw Error('Incomplete experiment')
writeFileSync(
  'runs.mjs',
  'export const runs = ' +
    JSON.stringify(
      runs.map((r, i) => ({ ...r, answer: answers[i] })),
      null,
      2,
    ) +
    '\n',
)
