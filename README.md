# Tracebook

[Browse Claude Cookbooks](https://yuvkun.me/tracebook/index.html) · [Open the retrieval lab](https://yuvkun.me/tracebook/lab.html) · [Watch the demo](https://yuvkun.me/media/tracebook.mp4)

![Tracebook notebook library](preview.jpg)

Read and search 105 original notebooks from [Anthropic’s Claude Cookbooks](https://github.com/anthropics/claude-cookbooks/tree/5484c267fba9131143ec5490643ad424faba18b4). Filter by topic, save recipes in this browser, copy code or download a notebook. The reader shows saved outputs. It never executes notebook code. Running downloads separately may require additional files and paid services.

## Run locally

Serve the repository with `python3 -m http.server 8080 --bind 127.0.0.1`. Open [the library](http://127.0.0.1:8080/) or [the lab](http://127.0.0.1:8080/lab.html). Run `node --test` for library integrity and retrieval tests.

## Update the catalogue

The [MIT-licensed snapshot](library/LICENSE) includes 101 registered examples and four additional notebooks. It is a reviewed subset of the repository. To regenerate metadata, check out the matching Anthropic revision alongside this project, then run `bun build-library.mjs ../claude-cookbooks`. The builder reads the upstream registry and authors and indexes only files already in `library/`. For a revision change, review the notebook files and images before updating the snapshot and tests. The reader uses local copies of Marked and DOMPurify with licences in `vendor/`.

## Retrieval lab

Compare ranking methods on an Australian payments handbook, inspect the evidence and repeat the experiment with your own notes.

## Recipe 1 • Establish a baseline

Select **Keyword** and ask “When will I get my money back?” Compare the top passage with the refund document. BM25 rewards rare matching terms. A lexical match can still point to the wrong document.

## Recipe 2 • Change the index

Switch to **Summary index**. The first passage of each fixture now includes a short manually authored description in the ranking index. Imported files use the opening sentence. **Rerank** adds passage-level term coverage and adjacent matches to the best twelve BM25 candidates. Open a citation to see the highlighted quote inside its passage. The browser only extracts text within the retrieved window. The collection tab shows the full source.

In **Collection**, add a plain text document with similar keywords. Try shorter passages or more overlap. Imported documents only live until reload.

## Recipe 3 • Measure the trade-off

Open **Evaluate** and add your own test question. Choose the expected source, inspect the rank changes and click a row to reproduce the search. Export JSON to keep the scores, questions and source names before reloading. Hit@k measures how often the expected document appears in the first k distinct results. MRR@k averages its reciprocal rank, with zero for misses. Reranking can hurt. The eight fixtures and their summaries share vocabulary by design, so these results demonstrate the method only. They do not measure answer quality. Use a larger held-out dataset for a meaningful benchmark.

## Reproduce the saved generation experiment

Choose Rerank, reset the sliders and open **Compare a generated answer** under a fixture result. Tracebook only offers a recorded answer when the question and evidence exactly match the saved run. The review is a human-readable critique. Try the spreadsheet question for a retrieval success followed by a generation failure.

On a Mac with Apple Intelligence and Xcode 27, run `node generate.mjs` to regenerate `runs.mjs` from the fixture set using Swift and Foundation Models. Review outputs and update the critique text in `lab.mjs` when regenerating. Model outputs vary across system releases. The hosted lab has no model server.

## Recipe 4 • Generate a grounded answer locally

Run `node --test` with Node 24 or newer, then run these commands in a shell. The first command prints the retrieved evidence. The second requires an existing local Ollama server and an already installed model. Replace the example model name with your own.

```sh
node cookbook.mjs "How do I reconcile a batch?"
TRACEBOOK_MODEL=llama3.2 node cookbook.mjs "How do I reconcile a batch?"
```

Pass local text file paths after the question to replace the sample corpus. Only the chosen excerpts, filenames and question are sent to the loopback server. The citation check validates reference numbers. Verify the actual claims against the sources.

## Reproduce the archive

[Anthropic’s original guide](cookbook/retrieval_augmented_generation/guide.ipynb), data and evaluation code are included from [claude-cookbooks at 5484c26](https://github.com/anthropics/claude-cookbooks/tree/5484c267fba9131143ec5490643ad424faba18b4) under its [MIT licence](cookbook/LICENSE). Run `node build-archive.mjs` to regenerate the browser summary from the published retrieval and end-to-end results. The archive is historical. It does not measure a new model run. Running the original notebook separately can require paid services.

The interactive Australian example uses local lexical ranking and synthetic data. To contribute a technique, add it to `engine.mjs` and include a counterexample in the tests. MIT.
