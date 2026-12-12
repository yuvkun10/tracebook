import { runs } from './runs.mjs'
import { collection, questions, rank, evaluate, chunks, extract } from './engine.mjs'
const $ = (s) => document.querySelector(s),
  all = (s) => [...document.querySelectorAll(s)]
const safe = (s) =>
  String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
const docs = [...collection],
  labels = ['Keyword', 'Summary index', 'Rerank']
let page = 0,
  mode = 2,
  query = questions[0][0]
const go = (n) => {
  page = n
  paint()
  window.scrollTo(0, 0)
}
const options = () => ['size', 'ov', 'k'].map((id) => Number($('#' + id).value))
const save = (obj) => {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' }))
  a.download = 'tracebook-run.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
function paint() {
  const [size, overlap, k] = options()
  $('#length').value = size + ' words'
  $('#overlap').value = overlap
  $('#top').value = k
  all('nav button').forEach((b, i) => {
    b.classList.toggle('active', page === i)
    b.onclick = () => go(i)
  })
  const title = ['Ask the handbook.', 'Measure retrieval.', 'Build your index.'][page]
  const intro = [
    'Trace an answer back to its source. Switch methods to see which passages survive.',
    'Eight labelled questions, one relevant document each. Imported notes compete with the fixtures.',
    'Start with the fictional payments handbook or add plain text. Your additions stay in memory until reload.',
  ][page]
  $('article').innerHTML =
    `<small>Field notes　 /　 0${page + 1}</small><h1>${title}</h1><p>${intro}</p><section></section>`
  const panel = $('section')
  if (page === 2) {
    panel.innerHTML =
      `<form><input type="file" accept=".md,.txt,text/plain" aria-label="Import a note"><button>Import note</button></form><p role="status"></p><small>${docs.length} documents　 /　 ${chunks(docs, size, overlap).length} passages</small>` +
      docs
        .map(
          (d, i) =>
            `<details><summary>${i + 1}.　${safe(d.title)}</summary><i>${safe(d.summary)}</i><p>${safe(d.text)}</p></details>`,
        )
        .join('')
    $('form').onsubmit = async (e) => {
      e.preventDefault()
      const f = $('[type=file]').files[0]
      if (!f || f.size > 60000 || !/\.(md|txt)$/i.test(f.name) || docs.length >= 16)
        return ($('[role=status]').textContent =
          'Choose a .txt or .md file up to 60 KB. Limit of 8 additions.')
      const text = (await f.text()).trim()
      if (!text || text.includes('\0'))
        return ($('[role=status]').textContent = 'Choose a non-empty text file.')
      docs.push({
        id: 'user' + docs.length,
        title: f.name,
        text,
        summary: text.split(/[.!?\n]/)[0].slice(0, 140),
      })
      paint()
    }
    return
  }
  if (page === 1) {
    const result = evaluate(docs, size, overlap, k)
    panel.innerHTML = `<div class="stats">${result.map((r, i) => `<div>${labels[i]}<strong>${(100 * r.hit).toFixed(1)}%</strong><meter min="0" max="1" value="${r.hit}"></meter>MRR　${r.mrr.toFixed(3)}</div>`).join('')}</div><p>Hit@${k} counts questions with a correct document in the first ${k} distinct results. Mean reciprocal rank rewards earlier matches. A miss scores zero.</p><small>Correct document rank　 /　 Keyword · Summary · Rerank</small>${questions.map(([q], i) => `<button class="trial" data-q="${i}">${q}<code>${result.map((r) => r.trials[i].position || '–').join('　 ')}　↗</code></button>`).join('')}<button class="export">Export evaluation ↓</button>`
    $('.export').onclick = () => save({ size, overlap, k, labels, result })
  } else {
    const results = rank(docs, query, mode, size, overlap).slice(0, k)
    panel.innerHTML = `<form><input id="query" aria-label="Question" value="${safe(query)}" required maxlength="250"><button>Retrieve →</button></form><div class="suggest">Try <button data-q="3">Exports</button><button data-q="4">Reconciliation</button><button data-q="0">Refunds</button></div>
 <div class="methods">${labels.map((t, i) => `<button aria-pressed="${i === mode}">${t}</button>`).join('')}</div>
 <p>${['BM25 ranks title and passage by term frequency and rarity.', 'Add a short topic summary to the first passage of each document.', 'Retrieve with summaries, then reward matching words and adjacent pairs in the top 12 passages.'][mode]}</p>
 <div class="answer"><small>Extractive answer　 /　 ${results.length} passages</small>${
   results.length
     ? extract(results, query)
         .map(
           (x) =>
             `<blockquote>${safe(x.quote)} <button data-ref="${x.index}">[${x.index}]</button></blockquote>`,
         )
         .join('')
     : '<p>No matching evidence. Try another question or import a note.</p>'
 }</div>
 ${results.map((r, i) => `<details id="ref${i + 1}"><summary>[${i + 1}]　${safe(r.title)} <code>${r.score.toFixed(2)}</code></summary><small>Words ${r.offset + 1}–${r.offset + r.body.split(/\s+/).length} · BM25 ${r.bm.toFixed(2)}</small><p>${safe(r.body)}</p><i>${safe(r.text)}</i></details>`).join('')}<button class="export">Evaluate all methods →</button>`
    $('form').onsubmit = (e) => {
      e.preventDefault()
      query = $('#query').value.trim()
      paint()
    }
    all('.methods button').forEach(
      (b, i) =>
        (b.onclick = () => {
          mode = i
          paint()
        }),
    )
    all('[data-ref]').forEach(
      (b) =>
        (b.onclick = () => {
          const el = $('#ref' + b.dataset.ref)
          el.open = true
          el.scrollIntoView({ block: 'center' })
        }),
    )
    const run = runs.find(
      (r) =>
        r.question === query &&
        JSON.stringify(r.evidence) ===
          JSON.stringify(results.map(({ title, body }) => ({ title, body }))),
    )
    if (run) {
      const notes = [
        'The answer preserves the refund window and the original card requirement.',
        'A pending hold and a completed debit are different. This answer confuses them.',
        'The response lists the evidence but loses the fourteen-day deadline.',
        'The model missed the CSV export option. Open the first source to check.',
        'Check that both processing fees and refunds were subtracted.',
        'The time starts from the transaction, not after settlement. Check the cut-off time too.',
        'Confirm account details before the transfer is retried.',
        'People are unavailable, but messages can still enter the queue.',
      ]
      const compare = document.createElement('details')
      compare.className = 'generation'
      compare.innerHTML =
        '<summary>Compare a generated answer</summary><small>Saved run · Apple Foundation Models</small><blockquote>' +
        safe(run.answer) +
        '</blockquote><p><b>Review</b>　' +
        safe(notes[runs.indexOf(run)]) +
        '</p>'
      $('.answer').after(compare)
    }
    $('.export').onclick = () => go(1)
  }
  all('[data-q]').forEach(
    (b) =>
      (b.onclick = () => {
        query = questions[+b.dataset.q][0]
        go(0)
      }),
  )
}
all('input[type=range]').forEach((b) => (b.oninput = paint))
$('#reset').onclick = () => {
  ;['size', 'ov', 'k'].forEach((id) => ($('#' + id).value = $('#' + id).defaultValue))
  paint()
}
paint()
