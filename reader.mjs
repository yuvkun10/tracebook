const $ = (selector) => document.querySelector(selector);
const create = (tag, text, cls) => {
  const el = document.createElement(tag);
  if (text) el.textContent = text;
  if (cls) el.className = cls;
  return el;
};
const display = (value) => value.replace(/\u2014/g, ", ");
const read = (value) => (Array.isArray(value) ? value.join("") : value || "");
const state = new URLSearchParams(location.search);
const key = "tracebook.saved.v1";
let saved = new Set();
try {
  saved = new Set(JSON.parse(localStorage.getItem(key) || "[]"));
} catch {}
const link = (label, url, cls) => {
  const a = create("a", label, cls);
  a.href = url;
  return a;
};
const root = new URL("./library/", location.href);
const commit = "5484c267fba9131143ec5490643ad424faba18b4";
const inShelf = state.get("saved") === "1";
const book = state.get("book");
const count = $("#count");
const q = $("#q");
const topic = $("#topic");
const order = $("#sort");
const shelf = $("#shelf");
const dateLabel = (iso) =>
  iso
    ? new Intl.DateTimeFormat("en-AU", {
        year: "numeric",
        month: "short",
        day: "numeric",
        timeZone: "UTC",
      }).format(new Date(iso))
    : "Repository extra";
function setURL() {
  const search = state.toString();
  history.replaceState(
    null,
    "",
    location.pathname + (search ? "?" + search : ""),
  );
}
function update(key, value) {
  if (value) state.set(key, value);
  else state.delete(key);
}
function pageFor(path) {
  const target = new URLSearchParams(state);
  target.set("book", path);
  return "?" + target;
}
function bookmark(item, onToggle) {
  const button = create("button", null, "bookmark");
  button.innerHTML =
    '<svg width="19" height="19" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12a1 1 0 0 1 1 1v17l-7-5-7 5V4a1 1 0 0 1 1-1Z"/></svg>';
  const sync = () => {
    button.setAttribute("aria-pressed", String(saved.has(item.path)));
    button.setAttribute("aria-label", "Save " + display(item.title));
    button.title = saved.has(item.path)
      ? "Remove from saved"
      : "Save on this device";
  };
  sync();
  button.onclick = () => {
    if (saved.has(item.path)) saved.delete(item.path);
    else saved.add(item.path);
    try {
      localStorage.setItem(key, JSON.stringify([...saved]));
    } catch {
      button.after(
        create(
          "span",
          "Storage is unavailable. Changes will last for this page only.",
        ),
      );
    }
    sync();
    onToggle?.();
  };
  return button;
}
function catalogue(items) {
  $(inShelf ? "#shelf" : "#home").setAttribute("aria-current", "page");
  if (inShelf) {
    $("h1").textContent = "Saved recipes";
    $(".intro").textContent = "Your reading list on this device.";
    document.title = "Saved recipes · Tracebook";
  }
  const topics = [...new Set(items.flatMap((r) => r.categories))].sort();
  const buttons = [];
  for (const cat of ["", ...topics]) {
    const title = cat || "All topics";
    topic.add(new Option(title, cat));
    const button = create("button", title);
    button.dataset.category = cat;
    button.append(create("span"));
    button.onclick = () => {
      topic.value = cat;
      filter();
    };
    $("#topics").append(button);
    buttons.push(button);
  }
  q.value = state.get("q") || "";
  topic.value = topics.includes(state.get("topic")) ? state.get("topic") : "";
  order.value = ["az", "short"].includes(state.get("sort"))
    ? state.get("sort")
    : "latest";
  let limit = Math.min(
    items.length,
    Math.max(12, Number(state.get("limit")) || 12),
  );
  function render() {
    const terms = q.value.toLowerCase().trim().split(/\s+/);
    const matching = items.filter((r) => {
      if (inShelf && !saved.has(r.path)) return false;
      const text = [
        r.title,
        r.description,
        ...r.authors,
        ...r.categories,
        r.path,
      ]
        .join(" ")
        .toLowerCase();
      return terms.every((term) => text.includes(term));
    });
    buttons.forEach((b) => {
      const cat = b.dataset.category;
      b.setAttribute("aria-pressed", String(cat === topic.value));
      b.lastChild.textContent = matching.filter(
        (r) => !cat || r.categories.includes(cat),
      ).length;
    });
    const found = matching.filter(
      (r) => !topic.value || r.categories.includes(topic.value),
    );
    found.sort(
      (a, b) =>
        (order.value === "short"
          ? a.cells - b.cells
          : order.value === "az"
            ? 0
            : (b.date || "").localeCompare(a.date || "")) ||
        a.title.localeCompare(b.title),
    );
    count.textContent =
      found.length + (found.length === 1 ? " notebook" : " notebooks");
    $("#clear").hidden = !q.value && !topic.value;
    const grid = $("#books");
    grid.replaceChildren();
    if (!found.length)
      grid.append(
        create(
          "p",
          inShelf && !saved.size
            ? "Use the bookmark on a recipe to save it here."
            : "No matching recipes. Try a different topic or search.",
          "empty",
        ),
      );
    for (const r of found.slice(0, limit)) {
      const box = create("article", null, "recipe");
      const heading = create("h2");
      heading.append(link(display(r.title), pageFor(r.path)));
      box.append(
        create("div", r.categories[0], "tags"),
        heading,
        create("p", display(r.description)),
        create(
          "div",
          dateLabel(r.date) + "  ·  " + r.cells + " cells",
          "stamp",
        ),
        bookmark(r, () => {
          if (inShelf) render();
        }),
      );
      grid.append(box);
    }
    $("#more").hidden = found.length <= limit;
  }
  function filter() {
    limit = 12;
    update("limit", null);
    update("q", q.value.trim());
    update("topic", topic.value);
    update("sort", order.value === "latest" ? "" : order.value);
    setURL();
    render();
  }
  q.oninput = filter;
  order.onchange = topic.onchange = filter;
  $("#clear").onclick = () => {
    q.value = "";
    topic.value = "";
    filter();
    q.focus();
  };
  $("#more").onclick = () => {
    const before = limit;
    limit += 12;
    update("limit", limit);
    setURL();
    render();
    $("#books").children[before]?.querySelector("a").focus();
  };
  document.addEventListener("keydown", (event) => {
    if (
      event.key === "/" &&
      !event.metaKey &&
      !event.ctrlKey &&
      !event.altKey &&
      event.target !== q
    ) {
      event.preventDefault();
      q.focus();
    }
  });
  window.onpageshow = (event) => {
    if (!event.persisted) return;
    try {
      saved = new Set(JSON.parse(localStorage.getItem(key) || "[]"));
    } catch {}
    render();
  };
  render();
}
async function renderBook(recipe, items) {
  $("#catalogue").hidden = true;
  const reader = $("#reader");
  reader.hidden = false;
  const side = create("aside"),
    article = create("article");
  const back = new URLSearchParams(state);
  back.delete("book");
  side.append(
    link(
      inShelf ? "← Saved recipes" : "← All recipes",
      back.size ? "?" + back : "./index.html",
    ),
  );
  reader.append(side, article);
  if (!recipe) {
    article.append(create("h1", "Notebook unavailable"));
    return;
  }
  document.title = display(recipe.title) + " · Tracebook";
  const source = new URL(recipe.path, root);
  const download = link("Download .ipynb", source, "primary");
  download.download = recipe.path.split("/").at(-1);
  const actions = create("div", null, "actions");
  actions.append(
    download,
    link(
      "Original source ↗",
      "https://github.com/anthropics/claude-cookbooks/blob/" +
        commit +
        "/" +
        recipe.path,
    ),
    bookmark(recipe),
  );
  if (recipe.categories.includes("RAG & Retrieval"))
    actions.append(link("Try the retrieval lab ↗", "./lab.html"));
  article.append(
    create("small", recipe.categories.join(" / "), "eyebrow"),
    create("h1", display(recipe.title)),
    create(
      "p",
      [
        recipe.authors.join(", ") || "Anthropic",
        dateLabel(recipe.date),
        recipe.code + " code cells",
      ].join(" · "),
      "intro",
    ),
    actions,
  );
  const status = create("p", "Loading notebook…");
  article.append(status);
  const [{ marked }, { default: purify }, response] = await Promise.all([
    import("./vendor/marked.mjs"),
    import("./vendor/purify.mjs"),
    fetch(source),
  ]);
  if (!response.ok) throw Error("Notebook not available");
  const notebook = await response.json();
  status.remove();
  const sections = [];
  const content = create("div");
  const attachments = Object.assign(
    {},
    ...notebook.cells.map((c) => c.attachments || {}),
  );
  const imageData = (data) => {
    const type = ["image/png", "image/jpeg", "image/webp", "image/gif"].find(
      (m) => data?.[m],
    );
    if (type)
      return "data:" + type + ";base64," + read(data[type]).replace(/\s/g, "");
  };
  function prose(markdown) {
    const box = create("div", null, "prose");
    const doc = purify.sanitize(marked.parse(markdown), {
      RETURN_DOM_FRAGMENT: true,
      ALLOWED_TAGS:
        "p em b i strong a del s ul ol li table thead tbody tr td th pre code h1 h2 h3 h4 h5 h6 blockquote br hr img sup sub details summary kbd div span".split(
          " ",
        ),
      ALLOWED_ATTR: [
        "href",
        "src",
        "alt",
        "title",
        "start",
        "colspan",
        "rowspan",
        "id",
      ],
    });
    for (const img of doc.querySelectorAll("img")) {
      const raw = img.getAttribute("src") || "";
      const embedded = imageData(attachments[raw.replace(/^attachment:/, "")]);
      const relative = raw.replace(
        /^https:\/\/raw\.githubusercontent\.com\/anthropics\/claude-cookbooks\/main\//,
        root.href,
      );
      const url = new URL(relative, source);
      if (embedded) img.src = embedded;
      else if (raw && url.href.startsWith(root.href)) img.src = url.href;
      else {
        img.replaceWith(document.createTextNode(img.alt || ""));
        continue;
      }
      img.loading = "lazy";
    }
    for (const a of doc.querySelectorAll("a[href]")) {
      const raw = a.getAttribute("href");
      if (raw.startsWith("#")) continue;
      const url = new URL(raw, source);
      if (!["http:", "https:"].includes(url.protocol)) {
        a.removeAttribute("href");
        continue;
      }
      if (url.href.startsWith(root.href)) {
        const path = decodeURIComponent(
          url.pathname.slice(root.pathname.length),
        );
        a.href = items.some((item) => item.path === path)
          ? pageFor(path) + url.hash
          : "https://github.com/anthropics/claude-cookbooks/blob/" +
            commit +
            "/" +
            path +
            url.hash;
      } else a.href = url.href;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
    }
    for (const heading of doc.querySelectorAll("h1,h2,h3")) {
      if (!content.childElementCount && heading.tagName === "H1") {
        heading.remove();
        continue;
      }
      heading.id ||=
        heading.textContent
          .toLowerCase()
          .trim()
          .replace(/[^\p{L}\p{N}\s-]/gu, "")
          .replace(/\s+/g, "-") || "section";
      if (sections.some((h) => h.id === heading.id))
        heading.id += "-" + sections.length;
      sections.push(heading);
    }
    const walker = document.createTreeWalker(doc, NodeFilter.SHOW_TEXT);
    while (walker.nextNode())
      if (!walker.currentNode.parentElement?.closest("code,pre"))
        walker.currentNode.nodeValue = display(walker.currentNode.nodeValue);
    box.append(doc);
    return box;
  }
  let num = 0;
  for (const cell of notebook.cells) {
    const text = read(cell.source);
    if (cell.cell_type === "markdown") {
      content.append(prose(text));
      continue;
    }
    if (cell.cell_type !== "code") {
      content.append(create("pre", text));
      continue;
    }
    const block = create("div", null, "codebox");
    const top = create("div", null, "cell-top");
    const copy = create("button", "Copy code");
    copy.onclick = async () => {
      try {
        await navigator.clipboard.writeText(text);
        copy.textContent = "Copied";
      } catch {
        copy.textContent = "Select code to copy";
      }
      setTimeout(() => (copy.textContent = "Copy code"), 1800);
    };
    top.append(
      create(
        "span",
        (notebook.metadata?.language_info?.name || "Code") +
          " / " +
          String(++num).padStart(2, "0"),
      ),
      copy,
    );
    const pre = create("pre");
    pre.append(create("code", text));
    block.append(top, pre);
    content.append(block);
    if (cell.outputs?.length) {
      const outputs = create("details");
      outputs.append(create("summary", "Saved output"));
      for (const o of cell.outputs) {
        const pic = imageData(o.data);
        if (pic) {
          const img = create("img");
          img.src = pic;
          img.alt = "Notebook output";
          outputs.append(img);
        } else if (o.data?.["text/markdown"])
          outputs.append(prose(read(o.data["text/markdown"])));
        else
          outputs.append(
            create(
              "pre",
              read(
                o.text ||
                  o.data?.["text/plain"] ||
                  o.traceback ||
                  o.data?.["text/html"],
              ) || "Interactive output available in Jupyter.",
            ),
          );
      }
      content.append(outputs);
    }
  }
  if (sections.length) side.append(create("h2", "On this page"));
  sections.forEach((h) =>
    side.append(
      link(
        h.textContent,
        "#" + encodeURIComponent(h.id),
        h.tagName === "H3" ? "sub" : "",
      ),
    ),
  );
  article.append(content);
  if (location.hash)
    document
      .getElementById(decodeURIComponent(location.hash.slice(1)))
      ?.scrollIntoView();
}
async function start() {
  const response = await fetch("./catalogue.json");
  if (!response.ok) throw Error("Catalogue unavailable");
  const items = await response.json();
  if (book)
    return renderBook(
      items.find((item) => item.path === book),
      items,
    );
  catalogue(items);
}
start().catch(() => {
  const msg = "Could not load the notebooks. Refresh the page to try again.";
  if (book) $("#reader article")?.append(create("p", msg));
  else count.textContent = msg;
});
