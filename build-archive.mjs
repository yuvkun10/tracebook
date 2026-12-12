import { readFileSync, writeFileSync } from 'node:fs'
const archive = []
for (const [file, label] of [
  ['retrieval', 'Retrieval'],
  ['end_to_end', 'End to end'],
]) {
  const source = JSON.parse(
    readFileSync('cookbook/retrieval_augmented_generation/data/' + file + '_results.json', 'utf8'),
  )
  const groups = Map.groupBy(source.results.results, (r) => r.provider.id)
  for (const [provider, rows] of groups) {
    const model = provider.split(':').at(-1).replaceAll('_', ' ')
    archive.push({ label, model, passed: rows.filter((r) => r.success).length, total: rows.length })
  }
}
writeFileSync('archive.mjs', 'export const archive = ' + JSON.stringify(archive, null, 2) + '\n')
