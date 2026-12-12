import { archive } from './archive.mjs'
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
const cases = [...questions],
  docs = [...collection],
  labels = ['Keyword', 'Summary index', 'Rerank']
let page = 0,
  mode = 2,
  query = questions[0][0]
const go = (n) => {
  if(n===page) return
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
function movement(result, i) {
  const before = result[0].trials[i].position,
    after = result[2].trials[i].position
  if (before === after) return before ? 'Same rank' : 'Both missed'
  if (!before) return 'Hit after reranking'
  if (!after) return 'Miss after reranking'
  return after < before ? 'Up ' + (before - after) : 'Down ' + (after - before)
}
const compact=matchMedia('(max-width:780px)')
const sizePanel=()=>{$('.tuning').open=!compact.matches}
sizePanel()
compact.addEventListener('change',sizePanel)
function paint() {
  // Preserve the draft and the file input when tuning the index.
  const previous=['#query','#case','#expected','input[type=file]'].map(selector=>[selector,$(selector)])
  const [size, overlap, k] = options()
  $('#length').value = size + ' words'
  $('#overlap').value = overlap
  $('#top').value = k
  all('nav button').forEach((b, i) => {
    b.classList.toggle('active', page === i)
    b.setAttribute('aria-current',i===page?'page':'false')
    b.onclick = () => go(i)
  })
  const title = ['Ask the handbook.', 'Measure retrieval.', 'Build your index.'][page]
  const intro = [
    'Trace an answer back to its source. Switch methods to see which passages survive.',
    `${cases.length} labelled questions. Add a question and choose which document should answer it.`,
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
    const result = evaluate(docs, size, overlap, k, cases)
    panel.innerHTML = `<div class="stats">${result.map((r, i) => `<div>${labels[i]}<strong>${(100 * r.hit).toFixed(1)}%</strong><meter min="0" max="1" value="${r.hit}"></meter>MRR　${r.mrr.toFixed(3)}</div>`).join('')}</div><p>Hit@${k} counts questions with a correct document in the first ${k} distinct results. Mean reciprocal rank rewards earlier matches. A miss scores zero.</p><small>Change from keyword to rerank　 /　 Keyword · Summary · Rerank</small>${cases.map(([q, id], i) => `<button class="trial" data-q="${i}"><span>${safe(q)}<small>${safe(docs.find((d) => d.id === id).title)} · ${movement(result, i)}</small></span><code>${result.map((r) => r.trials[i].position || '–').join('　 ')}　↗</code></button>`).join('')}<button class="export">Export evaluation ↓</button>`
    panel.querySelector('.stats').insertAdjacentHTML(
      'beforebegin',
      `<form class="benchmark">
 <label>Question<input id="case" required maxlength="180" placeholder="What is the refund window?"></label>
 <label>Expected source<select id="expected">${docs.map((d) => `<option value="${safe(d.id)}">${safe(d.title)}</option>`).join('')}</select></label>
 <button>Add question</button></form><p role="status"></p>`,
    )
    $('#expected').value = docs.at(-1).id
    $('.benchmark').onsubmit = (e) => {
      e.preventDefault()
      const q = $('#case').value.trim()
      if (!q || cases.some(([old]) => old.toLowerCase() === q.toLowerCase()) || cases.length >= 24) {
        $('[role=status]').textContent = 'Enter a unique question. You can add up to 16 questions.'
        return
      }
      cases.push([q, $('#expected').value])
      paint()
      const added = all('.trial').at(-1)
      added.focus({ preventScroll: true })
      added.scrollIntoView({ block: 'center' })
    }
    if (cases.length > questions.length) {
      $('.export').insertAdjacentHTML('afterend', '<button id="undo">Undo last question</button>')
      $('#undo').onclick = () => {
        cases.pop()
        paint()
      }
    }
    panel.insertAdjacentHTML(
      'beforeend',
      `<details class="archive"><summary>Anthropic cookbook results</summary><p>Archived July 2024 Promptfoo runs from the original guide. These use different documents and scoring rules from the Australian example above.</p><dl>${archive.map((row) => `<div><dt>${safe(row.label)} · ${safe(row.model)}</dt><dd>${row.passed} / ${row.total} passed</dd></div>`).join('')}</dl><a href="https://github.com/yuvkun10/tracebook/tree/main/cookbook/retrieval_augmented_generation/evaluation">Evaluation code ↗</a></details>`,
    )
    $('.export').onclick = () =>
      save({ size, overlap, k, labels, result, documents: docs.map(({ id, title }) => ({ id, title })) })
  } else {
    const results = rank(docs, query, mode, size, overlap).slice(0, k)
    const excerpt = extract(results, query)[0]
    function highlight(r, i) {
      if (!excerpt || excerpt.index !== i + 1) return safe(r.body)
      const offset = r.body.indexOf(excerpt.quote)
      return (
        safe(r.body.slice(0, offset)) +
        '<mark>' +
        safe(excerpt.quote) +
        '</mark>' +
        safe(r.body.slice(offset + excerpt.quote.length))
      )
    }
    panel.innerHTML = `<form><input id="query" aria-label="Question" value="${safe(query)}" required maxlength="250"><button>Retrieve →</button></form><div class="suggest">Try <button data-q="3">Exports</button><button data-q="4">Reconciliation</button><button data-q="0">Refunds</button></div>
 <div class="methods">${labels.map((t, i) => `<button aria-pressed="${i === mode}">${t}</button>`).join('')}</div>
 <p>${['BM25 ranks title and passage by term frequency and rarity.', 'Add a short topic summary to the first passage of each document.', 'Retrieve with summaries, then reward matching words and adjacent pairs in the top 12 passages.'][mode]}</p>
 <div class="answer"><small>Extractive answer　 /　 ${results.length} passages</small>${
   results.length
     ? [excerpt]
         .map(
           (x) =>
             `<blockquote>${safe(x.quote)} <button data-ref="${x.index}">[${x.index}]</button></blockquote>`,
         )
         .join('')
     : '<p>No matching evidence. Try another question or import a note.</p>'
 }</div>
 ${results.map((r, i) => `<details id="ref${i + 1}"><summary>[${i + 1}]　${safe(r.title)} <code>${r.score.toFixed(2)}</code></summary><small>Words ${r.offset + 1}–${r.offset + r.body.split(/\s+/).length} · BM25 ${r.bm.toFixed(2)}</small><p>${highlight(r, i)}</p><i>${safe(r.summary)}</i></details>`).join('')}<button class="export">Evaluate all methods →</button>`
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
          all('.methods button')[i]?.focus({preventScroll:true})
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
  for(const [selector,before] of previous){
    const after=$(selector)
    if(!after||!before) continue
    if(before.type==='file'&&before.files?.length)after.files=before.files
    if(selector==='#query'&&before.value!==before.defaultValue&&before.defaultValue===query)after.value=before.value
    if(selector==='#case'&&cases.length===Number(before.dataset.count))after.value=before.value
    if(selector==='#expected'&&[...after.options].some(o=>o.value===before.value))after.value=before.value
  }
  if($('#case'))$('#case').dataset.count=String(cases.length)
  all('[data-q]').forEach(
    (b) =>
      (b.onclick = () => {
        query = cases[+b.dataset.q][0]
        if(page === 0) paint()
        else go(0)
      }),
  )
}
all('input[type=range]').forEach((b) => (b.oninput = paint))
$('#reset').onclick = () => {
  ;['size', 'ov', 'k'].forEach((id) => ($('#' + id).value = $('#' + id).defaultValue))
  paint()
}
paint()
