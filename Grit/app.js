(function () {
  "use strict";

  /* ---------------------------------------------------------------- *
   * Elements
   * ---------------------------------------------------------------- */

  var body = document.body;
  var page = document.getElementById("page");
  var titleInput = document.getElementById("docTitle");
  var saveState = document.getElementById("saveState");
  var toolbar = document.getElementById("toolbar");
  var fontFamily = document.getElementById("fontFamily");
  var fontSize = document.getElementById("fontSize");
  var blockFormat = document.getElementById("blockFormat");
  var wordCount = document.getElementById("wordCount");
  var charCount = document.getElementById("charCount");
  var readTime = document.getElementById("readTime");

  var editorView = document.getElementById("editorView");
  var libraryView = document.getElementById("libraryView");
  var homeBtn = document.getElementById("homeBtn");
  var newDocBtn = document.getElementById("newDocBtn");
  var emptyNewBtn = document.getElementById("emptyNewBtn");
  var docGrid = document.getElementById("docGrid");
  var libraryMeta = document.getElementById("libraryMeta");
  var libraryEmpty = document.getElementById("libraryEmpty");
  var storageNote = document.getElementById("storageNote");

  var themeBtn = document.getElementById("themeBtn");
  var verseToast = document.getElementById("verseToast");
  var verseText = document.getElementById("verseText");
  var verseRef = document.getElementById("verseRef");
  var verseClose = document.getElementById("verseClose");

  var linkModal = document.getElementById("linkModal");
  var linkUrl = document.getElementById("linkUrl");
  var linkApply = document.getElementById("linkApply");
  var linkCancel = document.getElementById("linkCancel");

  var sheetWrap = document.querySelector(".sheet-wrap");
  var zoomIn = document.getElementById("zoomIn");
  var zoomOut = document.getElementById("zoomOut");
  var zoomLevel = document.getElementById("zoomLevel");

  var statusbar = document.getElementById("statusbar");
  var barRestore = document.getElementById("barRestore");
  var barRestoreText = document.getElementById("barRestoreText");

  var toastEl = document.getElementById("toast");
  var toastTimer = null;

  var savedRange = null;
  var lastVerse = -1;
  var autosaveTimer = null;
  var loadedDocId = null; // the document currently showing in the editor

  /* ---------------------------------------------------------------- *
   * Storage: documents live on the device and in the page link
   * ---------------------------------------------------------------- */

  var state = { docs: [], activeId: null, theme: "light" };
  var linkSaved = true;
  var deviceOk = null; // null until the first device write settles
  var deviceTimer = null;
  var DEVICE_CACHE = "grit-shelf-1";
  var DEVICE_PATH = "/__grit_shelf__";

  function compressPayload(payload) {
    try {
      if (window.LZString && window.LZString.compressToEncodedURIComponent) {
        return "lib=" + window.LZString.compressToEncodedURIComponent(payload);
      }
    } catch (e) {}
    return "libraw=" + encodeURIComponent(payload);
  }

  function shelfPayload() {
    return JSON.stringify({
      grit: 1,
      savedAt: Date.now(),
      docs: state.docs,
      activeId: state.activeId,
      theme: state.theme
    });
  }

  /* The Cache Storage tier is a real on-device store: it survives reloads,
     closing the browser, and phone restarts, without the APIs the sandbox blocks. */

  // touching window.caches throws inside a sandboxed frame, so guard the whole lookup
  function deviceCache() {
    try {
      return window.caches && window.caches.open ? window.caches : null;
    } catch (e) {
      return null;
    }
  }

  function deviceStoreReady() {
    return !!deviceCache();
  }

  function setDeviceOk(ok) {
    if (deviceOk === ok) return;
    deviceOk = ok;
    paintStorageState();
  }

  function deviceSaveNow() {
    if (!deviceStoreReady()) {
      setDeviceOk(false);
      return;
    }
    var store = deviceCache();
    if (!store) {
      setDeviceOk(false);
      return;
    }
    var payload = shelfPayload();
    store.open(DEVICE_CACHE).then(function (cache) {
      return cache.put(DEVICE_PATH, new Response(payload, {
        headers: { "Content-Type": "application/json; charset=utf-8" }
      }));
    }).then(function () {
      setDeviceOk(true);
    }).catch(function () {
      setDeviceOk(false);
    });
  }

  function scheduleDeviceSave() {
    clearTimeout(deviceTimer);
    deviceTimer = setTimeout(deviceSaveNow, 400);
  }

  function deviceLoad() {
    var store = deviceCache();
    if (!store) return Promise.resolve(null);
    return store.open(DEVICE_CACHE)
      .then(function (cache) { return cache.match(DEVICE_PATH); })
      .then(function (res) { return res ? res.text() : ""; })
      .then(function (text) {
        if (!text) return null;
        var data = JSON.parse(text);
        if (!data || !Array.isArray(data.docs)) return null;
        return data;
      })
      .catch(function () { return null; });
  }

  
function persist() {
  var payload = JSON.stringify({
    docs: state.docs,
    activeId: state.activeId,
    theme: state.theme
  });

  scheduleDeviceSave();

  // If the library is empty, remove its old data from the URL.
  if (!state.docs.length) {
    try {
      history.replaceState(
        null,
        "",
        location.pathname + location.search
      );
      linkSaved = true;
    } catch (e) {
      linkSaved = false;
    }
    return linkSaved;
  }
// Corentin Asterzikov

  var frag = compressPayload(payload);

  if (frag.length > 600000) {
    linkSaved = false;
    return false;
  }

  try {
    history.replaceState(null, "", "#" + frag);
    linkSaved = true;
  } catch (e) {
    linkSaved = false;
  }

  return linkSaved;
}


  function savePhrase() {
    if (deviceOk) return "Saved on this device";
    if (linkSaved) return "Saved to this link";
    return "Saved in this tab";
  }

  function storagePhrase() {
    if (deviceOk) return linkSaved ? "saved on this device and in this link" : "saved on this device";
    if (linkSaved) return "kept in this link";
    return "kept for this visit";
  }

  function paintStorageState() {
    saveState.textContent = savePhrase();
    saveState.classList.add("is-saved");
    paintLibraryMeta();
  }

  /* ---------------------------------------------------------------- *
   * Sanitizer: a link can carry markup, so clean it before it renders
   * ---------------------------------------------------------------- */

  var ALLOWED_TAGS = {
    P: 1, DIV: 1, BR: 1, SPAN: 1, B: 1, STRONG: 1, I: 1, EM: 1, U: 1, S: 1, STRIKE: 1,
    DEL: 1, INS: 1, MARK: 1, SUB: 1, SUP: 1, CODE: 1, PRE: 1, H1: 1, H2: 1, H3: 1, H4: 1,
    H5: 1, H6: 1, BLOCKQUOTE: 1, UL: 1, OL: 1, LI: 1, A: 1, HR: 1, FONT: 1
  };

  var ALLOWED_STYLES = {
    "font-size": 1, "font-family": 1, "font-weight": 1, "font-style": 1,
    "text-decoration": 1, "color": 1, "background-color": 1, "text-align": 1
  };

  function cleanStyle(value) {
    var out = [];
    String(value || "").split(";").forEach(function (pair) {
      var idx = pair.indexOf(":");
      if (idx < 0) return;
      var prop = pair.slice(0, idx).trim().toLowerCase();
      var val = pair.slice(idx + 1).trim();
      if (!ALLOWED_STYLES[prop]) return;
      if (!val || /[<>\\]/.test(val)) return;
      if (/url\s*\(/i.test(val) || /expression/i.test(val)) return;
      out.push(prop + ": " + val);
    });
    return out.join("; ");
  }

  function unwrap(node) {
    var parent = node.parentNode;
    if (!parent) return;
    while (node.firstChild) parent.insertBefore(node.firstChild, node);
    node.remove();
  }

  function sanitizeNode(node) {
    if (node.nodeType === 3) return;
    if (node.nodeType !== 1) {
      if (node.parentNode) node.remove();
      return;
    }

    var tag = node.tagName.toUpperCase();

    // scripts, frames, forms and styling tags go away with their contents
    if (tag === "SCRIPT" || tag === "STYLE" || tag === "IFRAME" || tag === "OBJECT" ||
        tag === "EMBED" || tag === "LINK" || tag === "META" || tag === "BASE" ||
        tag === "FORM" || tag === "INPUT" || tag === "BUTTON" || tag === "TEXTAREA" ||
        tag === "SELECT" || tag === "OPTION" || tag === "SVG" || tag === "MATH" ||
        tag === "TITLE" || tag === "NOSCRIPT" || tag === "TEMPLATE") {
      node.remove();
      return;
    }

    if (!ALLOWED_TAGS[tag]) {
      unwrap(node);
      return;
    }

    var styleValue = "";
    var href = null;
    var face = null;
    var size = null;
    var color = null;

    for (var i = node.attributes.length - 1; i >= 0; i--) {
      var attr = node.attributes[i];
      var name = attr.name.toLowerCase();
      if (name === "style") styleValue = cleanStyle(attr.value);
      else if (name === "href" && tag === "A") href = attr.value;
      else if (tag === "FONT" && name === "face") face = attr.value;
      else if (tag === "FONT" && name === "size") size = attr.value;
      else if (tag === "FONT" && name === "color") color = attr.value;
      node.removeAttribute(attr.name);
    }

    if (tag === "FONT") {
      var extra = [];
      if (styleValue) extra.push(styleValue);
      if (face && /^[#a-zA-Z0-9 ,'"-]+$/.test(face)) extra.push("font-family: " + face);
      if (color && /^#[0-9a-f]{3,8}$|^[a-z]+$/i.test(color)) extra.push("color: " + color);
      if (size) extra.push("font-size: " + (size === "7" ? "24px" : "16px"));

      var span = document.createElement("span");
      if (extra.length) span.setAttribute("style", cleanStyle(extra.join("; ")));
      while (node.firstChild) span.appendChild(node.firstChild);
      node.replaceWith(span);
      node = span;
      tag = "SPAN";
    } else if (styleValue) {
      node.setAttribute("style", styleValue);
    }

    if (tag === "A") {
      var url = String(href || "").trim();
      if (!/^(https?:|mailto:|tel:)/i.test(url)) {
        unwrap(node);
        return;
      }
      node.setAttribute("href", url);
      node.setAttribute("rel", "noopener noreferrer");
      node.setAttribute("target", "_blank");
    }

    var kids = [];
    for (var k = 0; k < node.childNodes.length; k++) kids.push(node.childNodes[k]);
    kids.forEach(sanitizeNode);
  }

  function sanitizeHtml(html) {
    if (typeof html !== "string" || !html) return "";
    var tpl = document.createElement("template");
    tpl.innerHTML = html;
    var kids = [];
    for (var i = 0; i < tpl.content.childNodes.length; i++) kids.push(tpl.content.childNodes[i]);
    kids.forEach(sanitizeNode);
    return tpl.innerHTML;
  }

  function readHash() {
    var h = location.hash.replace(/^#/, "");
    if (!h) return null;
    try {
      if (h.indexOf("lib=") === 0 && window.LZString) {
        return { library: JSON.parse(window.LZString.decompressFromEncodedURIComponent(h.slice(4))) };
      }
      if (h.indexOf("libraw=") === 0) {
        return { library: JSON.parse(decodeURIComponent(h.slice(7))) };
      }
      if (h.indexOf("d=") === 0 && window.LZString) {
        return { shared: JSON.parse(window.LZString.decompressFromEncodedURIComponent(h.slice(2))) };
      }
      if (h.indexOf("raw=") === 0) {
        return { shared: JSON.parse(decodeURIComponent(h.slice(4))) };
      }
    } catch (e) {}
    return null;
  }

  /* ---------------------------------------------------------------- *
   * Theme
   * ---------------------------------------------------------------- */

  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    var dark = theme === "dark";
    themeBtn.setAttribute("title", dark ? "Switch to light mode" : "Switch to dark mode");
    themeBtn.setAttribute("aria-label", dark ? "Switch to light mode" : "Switch to dark mode");
  }

  function initTheme(theme) {
    var pick = theme;
    if (pick !== "light" && pick !== "dark") {
      pick = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    }
    state.theme = pick;
    applyTheme(pick);
  }

  themeBtn.addEventListener("click", function () {
    var next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
    state.theme = next;
    applyTheme(next);
    persist();
  });

  /* ---------------------------------------------------------------- *
   * Zoom
   * ---------------------------------------------------------------- */

  var ZOOM_MIN = 40;
  var ZOOM_MAX = 200;
  var ZOOM_STEP = 10;
  var zoom = 100;

  function applyZoom(pct, remember) {
    pct = Math.round(pct);
    if (pct < ZOOM_MIN) pct = ZOOM_MIN;
    if (pct > ZOOM_MAX) pct = ZOOM_MAX;
    zoom = pct;
    sheetWrap.style.zoom = pct / 100;
    // past 100% let the page grow wider than the desk, like Word
    if (pct > 100) {
      sheetWrap.style.width = "760px";
      sheetWrap.style.maxWidth = "none";
      sheetWrap.style.flex = "0 0 auto";
    } else {
      sheetWrap.style.width = "";
      sheetWrap.style.maxWidth = "";
      sheetWrap.style.flex = "";
    }
    zoomLevel.textContent = pct + "%";
    zoomOut.disabled = pct <= ZOOM_MIN;
    zoomIn.disabled = pct >= ZOOM_MAX;
    if (remember !== false) {
      var doc = activeDoc();
      if (doc) {
        doc.zoom = pct;
        persist();
      }
    }
  }

  function zoomBy(step) {
    applyZoom(zoom + step);
  }

  zoomIn.addEventListener("click", function () { zoomBy(ZOOM_STEP); });
  zoomOut.addEventListener("click", function () { zoomBy(-ZOOM_STEP); });
  zoomLevel.addEventListener("click", function () { applyZoom(100); });

  document.addEventListener("keydown", function (e) {
    if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
    if (e.key === "=" || e.key === "+") {
      e.preventDefault();
      zoomBy(ZOOM_STEP);
    } else if (e.key === "-" || e.key === "_") {
      e.preventDefault();
      zoomBy(-ZOOM_STEP);
    } else if (e.key === "0") {
      e.preventDefault();
      applyZoom(100);
    }
  });

  document.getElementById("editorView").addEventListener("wheel", function (e) {
    if (!(e.ctrlKey || e.metaKey)) return;
    e.preventDefault();
    zoomBy(e.deltaY < 0 ? ZOOM_STEP : -ZOOM_STEP);
  }, { passive: false });

  /* ---------------------------------------------------------------- *
   * Selection helpers
   * ---------------------------------------------------------------- */

  function selectionInPage() {
    var sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return false;
    var node = sel.anchorNode;
    return !!(node && page.contains(node));
  }

  function rememberSelection() {
    if (!selectionInPage()) return;
    var sel = window.getSelection();
    savedRange = sel.getRangeAt(0).cloneRange();
  }

  function restoreSelection() {
    if (!savedRange) return;
    var sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(savedRange);
    page.focus();
  }

  document.addEventListener("selectionchange", function () {
    if (selectionInPage()) {
      rememberSelection();
      syncToolbar();
    }
  });

  /* ---------------------------------------------------------------- *
   * Formatting
   * ---------------------------------------------------------------- */

  
function run(command, value) {
  if (!selectionInPage() && savedRange) {
    restoreSelection();
  }

  if (!selectionInPage()) return;

  try {
    document.execCommand("styleWithCSS", false, false);
    document.execCommand(command, false, value || null);
  } catch (e) {}

  rememberSelection();
  page.focus();
  refresh();
  syncToolbar();
}


  var SERIF = ["Times New Roman", "Source Serif 4", "Georgia", "Lora", "Libre Baskerville", "Playfair Display", "Merriweather"];
  var MONO = ["Roboto Mono"];
  var HAND = ["Caveat"];

  function fontStack(name) {
    if (MONO.indexOf(name) > -1) return '"' + name + '", "Courier New", monospace';
    if (HAND.indexOf(name) > -1) return '"' + name + '", cursive';
    if (SERIF.indexOf(name) > -1) return '"' + name + '", Times, serif';
    return '"' + name + '", Helvetica, Arial, sans-serif';
  }

  var BLOCK_TAGS = /^(P|DIV|H[1-6]|LI|UL|OL|BLOCKQUOTE|PRE|TABLE|TR|TD|TH)$/;

  // Convert any legacy <font> tags inside a subtree, keeping their look as spans.
  function flattenFontTags(root) {
    root.querySelectorAll("font").forEach(function (tag) {
      var span = document.createElement("span");
      if (tag.getAttribute("face")) span.style.fontFamily = tag.getAttribute("face");
      if (tag.getAttribute("size")) span.style.fontSize = tag.getAttribute("size") === "7" ? "24px" : "16px";
      if (tag.getAttribute("color")) span.style.color = tag.getAttribute("color");
      span.innerHTML = tag.innerHTML;
      tag.replaceWith(span);
      flattenFontTags(span);
    });
  }

  // Clear the same property on nested elements so the newest choice wins.
  function overrideNested(root, prop) {
    if (!root.querySelectorAll) return;
    root.querySelectorAll("[style]").forEach(function (el) {
      if (el.style && el.style[prop]) el.style[prop] = "";
    });
  }

  function applyInlineStyle(prop, value) {
    if (!selectionInPage() && savedRange) restoreSelection();

    var sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    var range = sel.getRangeAt(0);
    if (!page.contains(range.commonAncestorContainer)) return;

    // Collapsed caret: carry the choice into whatever gets typed next, Word-style.
    if (range.collapsed) {
      var carrier = document.createElement("span");
      carrier.style[prop] = value;
      carrier.appendChild(document.createTextNode("\u200b"));
      range.insertNode(carrier);

      var caret = document.createRange();
      caret.setStart(carrier.firstChild, 1);
      caret.collapse(true);
      sel.removeAllRanges();
      sel.addRange(caret);
      page.focus();
      refresh();
      return;
    }

    var frag = range.extractContents();
    var out = document.createDocumentFragment();
    var first = null;
    var last = null;
    var node = frag.firstChild;

    while (node) {
      var next = node.nextSibling;
      var wrapper = node;

      if (node.nodeType === 1 && BLOCK_TAGS.test(node.tagName)) {
        node.style[prop] = value;
        flattenFontTags(node);
        overrideNested(node, prop);
      } else {
        wrapper = document.createElement("span");
        wrapper.style[prop] = value;
        wrapper.appendChild(node);
        flattenFontTags(wrapper);
        overrideNested(wrapper, prop);
      }

      out.appendChild(wrapper);
      if (!first) first = wrapper;
      last = wrapper;
      node = next;
    }

    range.insertNode(out);

    if (first && last) {
      var keep = document.createRange();
      keep.setStartBefore(first);
      keep.setEndAfter(last);
      sel.removeAllRanges();
      sel.addRange(keep);
      savedRange = keep.cloneRange();
    }

    page.focus();
    refresh();
  }

  function applyFontFamily(name) {
    applyInlineStyle("fontFamily", fontStack(name));
    paintFontSelect(name);
  }

  function applyFontSize(px) {
    applyInlineStyle("fontSize", px + "px");
    paintSizeSelect(px);
  }

  function paintSizeSelect(px) {
    var val = String(px);
    for (var i = 0; i < fontSize.options.length; i++) {
      if (fontSize.options[i].value === val) {
        fontSize.value = val;
        return;
      }
    }
  }

  // show the closed select in the typeface it names
  function paintFontSelect(name) {
    var stack = name ? fontStack(name) : getComputedStyle(page).fontFamily;
    fontFamily.style.fontFamily = stack;
  }

  toolbar.addEventListener("mousedown", function (e) {
    if (e.target.closest("button.tool, #linkBtn")) e.preventDefault();
  });

  toolbar.addEventListener("click", function (e) {
    var btn = e.target.closest("button.tool");
    if (!btn) return;
    var cmd = btn.getAttribute("data-cmd");
    var value = btn.getAttribute("data-value");
    if (cmd) run(cmd, value);
  });

  fontFamily.addEventListener("change", function () {
    applyFontFamily(fontFamily.value);
  });

  fontSize.addEventListener("change", function () {
    applyFontSize(fontSize.value);
  });

  blockFormat.addEventListener("change", function () {
    run("formatBlock", "<" + blockFormat.value + ">");
  });

  function syncToolbar() {
    var cmds = ["bold", "italic", "underline", "strikeThrough", "insertUnorderedList", "insertOrderedList",
      "justifyLeft", "justifyCenter", "justifyRight", "justifyFull"];
    cmds.forEach(function (cmd) {
      var btn = toolbar.querySelector('[data-cmd="' + cmd + '"]');
      if (!btn) return;
      var on = false;
      try { on = document.queryCommandState(cmd); } catch (e) {}
      btn.classList.toggle("is-active", !!on);
    });

    try {
      var sel = window.getSelection();
      if (sel && sel.anchorNode && page.contains(sel.anchorNode)) {
        var el = sel.anchorNode.nodeType === 3 ? sel.anchorNode.parentElement : sel.anchorNode;
        var cs = window.getComputedStyle(el);
        var family = (cs.fontFamily || "").split(",")[0].replace(/["']/g, "").trim();
        var matched = null;
        for (var i = 0; i < fontFamily.options.length; i++) {
          if (fontFamily.options[i].value.toLowerCase() === family.toLowerCase()) {
            matched = fontFamily.options[i].value;
            break;
          }
        }
        if (matched) {
          fontFamily.value = matched;
          paintFontSelect(matched);
        }

        var px = Math.round(parseFloat(cs.fontSize));
        for (var j = 0; j < fontSize.options.length; j++) {
          if (Number(fontSize.options[j].value) === px) {
            fontSize.value = fontSize.options[j].value;
            break;
          }
        }
      }
    } catch (e) {}

    try {
      var block = String(document.queryCommandValue("formatBlock") || "").toLowerCase().replace(/[<>]/g, "");
      var map = { h1: "h1", h2: "h2", h3: "h3", blockquote: "blockquote", p: "p", div: "p" };
      if (map[block]) blockFormat.value = map[block];
    } catch (e) {}
  }

  /* ---------------------------------------------------------------- *
   * Link dialog
   * ---------------------------------------------------------------- */

  document.getElementById("linkBtn").addEventListener("click", function () {
    rememberSelection();
    var active = null;
    try { active = document.queryCommandValue("createLink"); } catch (e) {}
    linkUrl.value = active && active !== "false" ? active : "";
    linkModal.hidden = false;
    setTimeout(function () { linkUrl.focus(); linkUrl.select(); }, 30);
  });

  function closeLinkModal() { linkModal.hidden = true; }

  linkCancel.addEventListener("click", closeLinkModal);
  linkModal.addEventListener("click", function (e) {
    if (e.target === linkModal) closeLinkModal();
  });

  linkApply.addEventListener("click", function () {
    var url = linkUrl.value.trim();
    closeLinkModal();
    restoreSelection();
    if (!url) { run("unlink"); return; }
    if (!/^(https?:|mailto:|tel:)/i.test(url)) url = "https://" + url;
    run("createLink", url);
  });

  linkUrl.addEventListener("keydown", function (e) {
    if (e.key === "Enter") { e.preventDefault(); linkApply.click(); }
    if (e.key === "Escape") closeLinkModal();
  });

  /* ---------------------------------------------------------------- *
   * Document editing surface
   * ---------------------------------------------------------------- */

  page.setAttribute("data-placeholder", "Start writing. Select text to change its font, size, or style.");

  function updateEmptyState() {
    var text = page.innerText.replace(/\u200b/g, "").trim();
    page.classList.toggle("is-empty", text.length === 0);
  }

  function countWords(text) {
    return text.trim() ? text.trim().split(/\s+/).length : 0;
  }

  function updateCounts() {
    var text = page.innerText.replace(/\u200b/g, "");
    var words = countWords(text);
    wordCount.textContent = words.toLocaleString() + (words === 1 ? " word" : " words");
    charCount.textContent = text.length.toLocaleString() + (text.length === 1 ? " character" : " characters");
    readTime.textContent = (words === 0 ? 0 : Math.max(1, Math.round(words / 220))) + " min read";
    if (barRestoreText) barRestoreText.textContent = wordCount.textContent;
  }

  /* the word count bar folds away on a click, a small chip brings it back */
  function setBarHidden(hidden) {
    statusbar.hidden = hidden;
    barRestore.hidden = !hidden;
    body.classList.toggle("bar-hidden", hidden);
    if (hidden) barRestoreText.textContent = wordCount.textContent;
  }

  statusbar.addEventListener("click", function (e) {
    if (e.target.closest("button, input, select, a, .zoom")) return;
    setBarHidden(true);
  });

  barRestore.addEventListener("click", function () {
    setBarHidden(false);
  });


  function refresh() {
    updateEmptyState();
    updateCounts();
    scheduleSave();
  }

  page.addEventListener("input", refresh);

  page.addEventListener("paste", function (e) {
    e.preventDefault();
    var text = (e.clipboardData || window.clipboardData).getData("text/plain");
    document.execCommand("insertText", false, text);
  });

  page.addEventListener("keydown", function (e) {
    if (e.key === "Tab") {
      e.preventDefault();
      document.execCommand("insertText", false, "    ");
    }
  });

  /* ---------------------------------------------------------------- *
   * Documents
   * ---------------------------------------------------------------- */

  function uid() {
    return "d" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function activeDoc() {
    for (var i = 0; i < state.docs.length; i++) {
      if (state.docs[i].id === state.activeId) return state.docs[i];
    }
    return null;
  }

  function plainText(html) {
    var spaced = String(html || "")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/(div|p|h[1-6]|li|blockquote)>/gi, "\n")
      .replace(/<(div|p|h[1-6]|li|blockquote)\b[^>]*>/gi, "\n");
    // a <template> keeps markup inert, so nothing inside it can load or fire
    var tmp = document.createElement("template");
    tmp.innerHTML = spaced;
    return (tmp.content.textContent || "").replace(/\u200b/g, "").replace(/[ \t]+/g, " ").trim();
  }

  function saveNow() {
    var doc = activeDoc();
    if (!doc) return;
    // the shelf can point at a different document than the editor is showing,
    // so never write the editor's contents into the wrong one
    if (loadedDocId && doc.id !== loadedDocId) return;

    var typed = (titleInput.value || "").trim();
    var text = page.innerText.replace(/\u200b/g, "");

    // an untouched "Untitled document" borrows the first written line, like a fresh draft
    if (!typed || typed === "Untitled document") {
      var firstLine = text.split("\n").map(function (line) { return line.trim(); }).filter(Boolean)[0];
      if (firstLine) {
        typed = firstLine.slice(0, 60);
        if (document.activeElement !== titleInput) titleInput.value = typed;
      }
    }

    doc.title = typed || "Untitled document";
    doc.html = page.innerHTML;
    doc.updatedAt = Date.now();
    doc.words = countWords(text);
    persist();
  }

  function scheduleSave() {
    var doc = activeDoc();
    if (!doc) return;
    saveState.textContent = "Saving…";
    saveState.classList.remove("is-saved");
    clearTimeout(autosaveTimer);
    autosaveTimer = setTimeout(function () {
      saveNow();
      saveState.textContent = savePhrase();
      saveState.classList.add("is-saved");
    }, 600);
  }

  function openDoc(id) {
    var doc = null;
    for (var i = 0; i < state.docs.length; i++) {
      if (state.docs[i].id === id) doc = state.docs[i];
    }
    if (!doc) return;

    // only flush the document we are leaving, never the one we are opening
    var current = activeDoc();
    if (current && current.id !== doc.id) saveNow();
    state.activeId = doc.id;
    loadedDocId = doc.id;
    persist();

    titleInput.value = doc.title || "Untitled document";
    page.innerHTML = sanitizeHtml(doc.html || "");
    updateEmptyState();
    updateCounts();
    paintFontSelect(null);
    applyZoom(doc.zoom || 100, false);
    saveState.textContent = savePhrase();
    saveState.classList.add("is-saved");

    editorView.hidden = false;
    libraryView.hidden = true;
    body.classList.remove("view-library");
    body.classList.add("view-editor");
    window.scrollTo(0, 0);
  }

  function newDoc() {
    saveNow();
    var doc = { id: uid(), title: "Untitled document", html: "", updatedAt: Date.now(), words: 0 };
    state.docs.unshift(doc);
    state.activeId = doc.id;
    persist();
    openDoc(doc.id);
    doc.updatedAt = Date.now();
    persist();
    titleInput.focus();
    titleInput.select();
  }

  function deleteDoc(id) {
    var removed = null;
    state.docs = state.docs.filter(function (d) {
      if (d.id === id) { removed = d; return false; }
      return true;
    });
    if (state.activeId === id) state.activeId = null;
    persist();
    renderLibrary();
    if (removed) showToast("“" + (removed.title || "Document") + "” deleted");
  }

  function formatDate(ts) {
    var d = new Date(ts);
    var now = new Date();
    var sameDay = d.toDateString() === now.toDateString();
    if (sameDay) {
      return "Today, " + d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    }
    var yesterday = new Date(now.getTime() - 86400000);
    if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
    return d.toLocaleDateString([], { month: "short", day: "numeric" });
  }

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function renderLibrary() {
    var docs = state.docs.slice().sort(function (a, b) {
      return (b.updatedAt || 0) - (a.updatedAt || 0);
    });

    docGrid.innerHTML = "";
    libraryEmpty.hidden = docs.length > 0;

    docs.forEach(function (doc) {
      var text = plainText(doc.html);
      var body = text.split("\n").slice(1).join("\n");
      if (!body.trim()) body = "";
      var card = document.createElement("article");
      card.className = "doc-card" + (doc.id === state.activeId ? " is-active" : "");
      card.setAttribute("tabindex", "0");
      card.setAttribute("role", "button");
      card.setAttribute("data-id", doc.id);

      var snippets = body ? body.replace(/\s+/g, " ").trim().slice(0, 200) : "";
      var snippetText = snippets || (text.trim() ? "Just a title so far." : "Blank page, waiting for you.");
      card.innerHTML =
        '<h3 class="doc-card-title">' + escapeHtml(doc.title || "Untitled document") + "</h3>" +
        '<p class="doc-card-snippet' + (snippets ? "" : " is-blank") + '">' +
          escapeHtml(snippetText) +
        "</p>" +
        '<p class="doc-card-meta">' + formatDate(doc.updatedAt || Date.now()) +
          '<span class="dot" aria-hidden="true"></span>' +
          (doc.words || 0) + ((doc.words || 0) === 1 ? " word" : " words") +
        "</p>" +
        '<button class="doc-del" type="button" data-del="' + escapeHtml(doc.id) + '" aria-label="Delete document" title="Delete">' +
          '<svg viewBox="0 0 24 24" class="ico" aria-hidden="true"><path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12M10 11v5M14 11v5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
        "</button>";

      docGrid.appendChild(card);
    });

    paintLibraryMeta();
  }

  function paintLibraryMeta() {
    var n = state.docs.length;
    libraryMeta.textContent = n === 0
      ? "Nothing saved yet"
      : n + (n === 1 ? " document" : " documents") + " · " + storagePhrase();

    var atRisk = !deviceOk && !linkSaved;
    storageNote.hidden = !atRisk;
    if (atRisk) {
      storageNote.textContent = "This browser won't keep documents between visits. Save a copy to your device, or copy a share link, to hold on to one.";
    }
  }

  docGrid.addEventListener("click", function (e) {
    var del = e.target.closest("[data-del]");
    if (del) {
      e.stopPropagation();
      deleteDoc(del.getAttribute("data-del"));
      return;
    }
    var card = e.target.closest(".doc-card");
    if (card) openDoc(card.getAttribute("data-id"));
  });

  docGrid.addEventListener("keydown", function (e) {
    if (e.key !== "Enter" && e.key !== " ") return;
    var card = e.target.closest(".doc-card");
    if (!card || e.target.closest("[data-del]")) return;
    e.preventDefault();
    openDoc(card.getAttribute("data-id"));
  });

  function showLibrary() {
    saveNow();
    editorView.hidden = true;
    libraryView.hidden = false;
    body.classList.remove("view-editor");
    body.classList.add("view-library");
    renderLibrary();
    window.scrollTo(0, 0);
  }

  homeBtn.addEventListener("click", function () {
    if (body.classList.contains("view-editor")) {
      showLibrary();
    } else {
      var doc = activeDoc() || state.docs[0];
      if (doc) openDoc(doc.id);
    }
  });

  newDocBtn.addEventListener("click", newDoc);
  emptyNewBtn.addEventListener("click", newDoc);

  titleInput.addEventListener("input", function () {
    var doc = activeDoc();
    if (doc) doc.title = titleInput.value;
    scheduleSave();
  });

  titleInput.addEventListener("keydown", function (e) {
    if (e.key === "Enter") {
      e.preventDefault();
      page.focus();
    }
  });

  /* ---------------------------------------------------------------- *
   * Share links
   * ---------------------------------------------------------------- */

  function encodePayload() {
    var json = JSON.stringify({ t: titleInput.value, h: page.innerHTML });
    if (window.LZString && window.LZString.compressToEncodedURIComponent) {
      return "d=" + window.LZString.compressToEncodedURIComponent(json);
    }
    return "raw=" + encodeURIComponent(json);
  }

  function shareUrl() {
    return location.href.split("#")[0] + "#" + encodePayload();
  }

  function importSharedDoc() {
    var parsed = readHash();
    var data = parsed && parsed.shared;
    if (!data || typeof data.h !== "string") return false;
    var cleanHtml = sanitizeHtml(data.h);
    var doc = {
      id: uid(),
      title: String(data.t || "Shared document").slice(0, 120),
      html: cleanHtml,
      updatedAt: Date.now(),
      words: countWords(plainText(cleanHtml))
    };
    state.docs.unshift(doc);
    state.activeId = doc.id;
    persist();
    try { history.replaceState(null, "", location.pathname + location.search); } catch (e) {}
    return true;
  }

  /* ---------------------------------------------------------------- *
   * Downloads
   * ---------------------------------------------------------------- */

  function safeName() {
    var base = (titleInput.value || "Untitled document").trim().replace(/[\\/:*?"<>|]+/g, "").slice(0, 60);
    return base || "Untitled document";
  }

  function downloadBlob(content, mime, filename) {
    var blob = new Blob([content], { type: mime });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
  }

  var baseStyles =
    "@page{size:8.5in 11in;margin:1in}" +
    "body{font-family:'Times New Roman',Times,serif;font-size:12pt;line-height:1.6;color:#262320;margin:1in}" +
    "h1{font-size:24pt;line-height:1.2;margin:0 0 12pt}" +
    "h2{font-size:17pt;margin:18pt 0 8pt}" +
    "h3{font-size:14pt;margin:14pt 0 6pt}" +
    "p{margin:0 0 10pt}" +
    "blockquote{margin:12pt 0;padding-left:12pt;border-left:3px solid #2c5d50;color:#5d564c;font-style:italic}" +
    "ul,ol{padding-left:22pt} li{margin-bottom:5pt}" +
    "a{color:#2c5d50}";

  function buildWordFile() {
    return (
      '<html xmlns:o="urn:schemas-microsoft-com:office:office" ' +
      'xmlns:w="urn:schemas-microsoft-com:office:word" ' +
      'xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="utf-8">' +
      "<title>" + escapeHtml(titleInput.value) + "</title>" +
      "<!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View>" +
      "<w:Zoom>100</w:Zoom><w:DoNotOptimizeForBrowser/></w:WordDocument></xml><![endif]-->" +
      "<style>" + baseStyles + "</style></head><body>" + page.innerHTML + "</body></html>"
    );
  }

  function buildHtmlFile() {
    return (
      "<!DOCTYPE html><html lang=\"en\"><head><meta charset=\"utf-8\">" +
      "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">" +
      "<title>" + escapeHtml(titleInput.value) + "</title>" +
      "<link href=\"https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600&family=Source+Serif+4:ital,opsz,wght@0,8..60,400;0,8..60,600;1,8..60,400&display=swap\" rel=\"stylesheet\">" +
      "<style>" + baseStyles.replace("@page{size:8.5in 11in;margin:1in}", "") +
      "body{max-width:44rem;margin:6vh auto;padding:0 1.5rem;font-size:18px}" +
      "</style></head><body>" + page.innerHTML + "</body></html>"
    );
  }

  var downloadMenu = document.getElementById("downloadMenu");
  var downloadBtn = document.getElementById("downloadBtn");

  downloadMenu.addEventListener("click", function (e) {
    var item = e.target.closest("button[data-format]");
    if (!item) return;
    var format = item.getAttribute("data-format");
    closeMenus();

    if (format === "grit") {
      saveShelfFile();
    } else if (format === "doc") {
      downloadBlob(buildWordFile(), "application/msword", safeName() + ".doc");
      showToast("Word file downloaded");
    } else if (format === "html") {
      downloadBlob(buildHtmlFile(), "text/html;charset=utf-8", safeName() + ".html");
      showToast("Web page downloaded");
    } else {
      downloadBlob(page.innerText.replace(/\n{3,}/g, "\n\n"), "text/plain;charset=utf-8", safeName() + ".txt");
      showToast("Plain text downloaded");
    }
  });

  /* ---------------------------------------------------------------- *
   * Device files: a copy to keep, move, or open on another device
   * ---------------------------------------------------------------- */

  function shelfFileName() {
    var pad = function (n) { return (n < 10 ? "0" : "") + n; };
    var d = new Date();
    return "Grit documents " + d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + ".grit";
  }

  function saveShelfFile() {
    saveNow();
    downloadBlob(shelfPayload(), "application/json", shelfFileName());
    showToast("Grit file saved — open it whenever you like");
  }

  function importShelfText(text) {
    var data = null;
    try { data = JSON.parse(String(text || "")); } catch (e) { data = null; }
    if (!data) {
      showToast("That file isn't a Grit document");
      return;
    }

    var raw = [];
    if (Array.isArray(data.docs)) raw = data.docs;
    else if (typeof data.h === "string") raw = [{ title: data.t, html: data.h }];
    else if (typeof data.html === "string") raw = [{ title: data.title, html: data.html }];

    var added = 0;
    var skipped = 0;
    var firstAddedId = null;

    raw.forEach(function (item) {
      if (!item || typeof item.html !== "string") return;
      var html = sanitizeHtml(item.html);
      var match = null;
      if (typeof item.id === "string") {
        for (var i = 0; i < state.docs.length; i++) {
          if (state.docs[i].id === item.id) match = state.docs[i];
        }
      }
      if (match && (match.updatedAt || 0) >= (item.updatedAt || 0)) {
        skipped++;
        return;
      }

      var doc = {
        id: match ? match.id : uid(),
        title: String(item.title || "Untitled document").slice(0, 120),
        html: html,
        updatedAt: typeof item.updatedAt === "number" ? item.updatedAt : Date.now(),
        words: countWords(plainText(html)),
        zoom: typeof item.zoom === "number" ? item.zoom : 100
      };

      if (match) {
        for (var j = 0; j < state.docs.length; j++) {
          if (state.docs[j].id === match.id) state.docs[j] = doc;
        }
      } else {
        state.docs.unshift(doc);
      }
      if (!firstAddedId) firstAddedId = doc.id;
      added++;
    });

    if (!added) {
      showToast(skipped ? "Already saved on this device" : "No documents in that file");
      return;
    }

    state.activeId = firstAddedId || state.docs[0].id;
    persist();
    renderLibrary();
    showToast(added === 1 ? "1 document added from your device" : added + " documents added from your device");
  }

  var fileInput = document.getElementById("fileInput");
  var openFileBtn = document.getElementById("openFileBtn");
  var saveCopyBtn = document.getElementById("saveCopyBtn");

  if (openFileBtn) {
    openFileBtn.addEventListener("click", function () {
      fileInput.value = "";
      fileInput.click();
    });
  }

  if (saveCopyBtn) saveCopyBtn.addEventListener("click", saveShelfFile);

  if (fileInput) {
    fileInput.addEventListener("change", function () {
      var file = fileInput.files && fileInput.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () { importShelfText(reader.result); };
      reader.onerror = function () { showToast("That file could not be read"); };
      reader.readAsText(file);
    });
  }

  /* ---------------------------------------------------------------- *
   * Share actions
   * ---------------------------------------------------------------- */

  var shareMenu = document.getElementById("shareMenu");
  var shareBtn = document.getElementById("shareBtn");

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (e) {
      try {
        var ta = document.createElement("textarea");
        ta.value = text;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        var ok = document.execCommand("copy");
        document.body.removeChild(ta);
        return ok;
      } catch (err) {
        return false;
      }
    }
  }

  async function copyRich() {
    var html = buildHtmlFile();
    var text = page.innerText;
    try {
      if (window.ClipboardItem && navigator.clipboard && navigator.clipboard.write) {
        await navigator.clipboard.write([
          new ClipboardItem({
            "text/html": new Blob([html], { type: "text/html" }),
            "text/plain": new Blob([text], { type: "text/plain" })
          })
        ]);
        return true;
      }
    } catch (e) {}
    return copyText(text);
  }

  shareMenu.addEventListener("click", async function (e) {
    var item = e.target.closest("button[data-share]");
    if (!item) return;
    var mode = item.getAttribute("data-share");
    closeMenus();

    if (mode === "link") {
      var ok = await copyText(shareUrl());
      showToast(ok ? "Share link copied — it carries this document" : "Could not copy automatically");
    } else if (mode === "richtext") {
      var okRich = await copyRich();
      showToast(okRich ? "Formatted text copied" : "Could not copy");
    } else {
      var bodyText = page.innerText;
      if (bodyText.length > 1600) bodyText = bodyText.slice(0, 1600) + "\n\n[Open the full document here: " + shareUrl() + "]";
      var subject = encodeURIComponent(titleInput.value || "Document");
      window.location.href = "mailto:?subject=" + subject + "&body=" + encodeURIComponent(bodyText);
      showToast("Opening your mail app");
    }
  });

  /* ---------------------------------------------------------------- *
   * Menus & toast
   * ---------------------------------------------------------------- */

  function closeMenus() {
    [downloadMenu, shareMenu].forEach(function (m) { m.hidden = true; });
    [downloadBtn, shareBtn].forEach(function (b) { b.setAttribute("aria-expanded", "false"); });
  }

  function toggleMenu(menu, btn) {
    var willOpen = menu.hidden;
    closeMenus();
    if (willOpen) {
      menu.hidden = false;
      btn.setAttribute("aria-expanded", "true");
    }
  }

  downloadBtn.addEventListener("click", function (e) {
    e.stopPropagation();
    toggleMenu(downloadMenu, downloadBtn);
  });

  shareBtn.addEventListener("click", function (e) {
    e.stopPropagation();
    toggleMenu(shareMenu, shareBtn);
  });

  document.addEventListener("click", function (e) {
    if (!e.target.closest(".menu-wrap")) closeMenus();
  });

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") {
      closeMenus();
      if (!linkModal.hidden) closeLinkModal();
    }
  });

  function showToast(message) {
    toastEl.textContent = message;
    toastEl.hidden = false;
    requestAnimationFrame(function () { toastEl.classList.add("is-visible"); });
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toastEl.classList.remove("is-visible");
      setTimeout(function () { toastEl.hidden = true; }, 220);
    }, 2600);
  }

  /* ---------------------------------------------------------------- *
   * Bible verses
   * ---------------------------------------------------------------- */

  var VERSES = [
    { t: "For I know the plans I have for you, declares the Lord, plans for welfare and not for evil, to give you a future and a hope.", r: "Jeremiah 29:11" },
    { t: "I can do all things through him who strengthens me.", r: "Philippians 4:13" },
    { t: "The Lord is my shepherd; I shall not want.", r: "Psalm 23:1" },
    { t: "Trust in the Lord with all your heart, and do not lean on your own understanding.", r: "Proverbs 3:5" },
    { t: "Be strong and courageous. Do not be frightened, and do not be dismayed, for the Lord your God is with you wherever you go.", r: "Joshua 1:9" },
    { t: "Cast all your anxiety on him because he cares for you.", r: "1 Peter 5:7" },
    { t: "But they who wait for the Lord shall renew their strength; they shall mount up with wings like eagles.", r: "Isaiah 40:31" },
    { t: "Your word is a lamp to my feet and a light to my path.", r: "Psalm 119:105" },
    { t: "And we know that for those who love God all things work together for good.", r: "Romans 8:28" },
    { t: "Fear not, for I am with you; be not dismayed, for I am your God; I will strengthen you, I will help you.", r: "Isaiah 41:10" },
    { t: "Let all that you do be done in love.", r: "1 Corinthians 16:14" },
    { t: "The light shines in the darkness, and the darkness has not overcome it.", r: "John 1:5" },
    { t: "Do not be anxious about tomorrow, for tomorrow will be anxious for itself. Sufficient for the day is its own trouble.", r: "Matthew 6:34" },
    { t: "He gives power to the faint, and to him who has no might he increases strength.", r: "Isaiah 40:29" },
    { t: "Rejoice always, pray without ceasing, give thanks in all circumstances.", r: "1 Thessalonians 5:16-18" },
    { t: "The steadfast love of the Lord never ceases; his mercies never come to an end; they are new every morning.", r: "Lamentations 3:22-23" },
    { t: "Peace I leave with you; my peace I give to you. Let not your hearts be troubled, neither let them be afraid.", r: "John 14:27" },
    { t: "Delight yourself in the Lord, and he will give you the desires of your heart.", r: "Psalm 37:4" },
    { t: "God is our refuge and strength, a very present help in trouble.", r: "Psalm 46:1" },
    { t: "Whatever you do, work heartily, as for the Lord and not for men.", r: "Colossians 3:23" },
    { t: "Ask, and it will be given to you; seek, and you will find; knock, and it will be opened to you.", r: "Matthew 7:7" },
    { t: "The Lord your God is in your midst, a mighty one who will save.", r: "Zephaniah 3:17" },
    { t: "Let us not grow weary of doing good, for in due season we will reap, if we do not give up.", r: "Galatians 6:9" },
    { t: "Be still, and know that I am God.", r: "Psalm 46:10" },
    { t: "The joy of the Lord is your strength.", r: "Nehemiah 8:10" },
    { t: "For God gave us a spirit not of fear but of power and love and self-control.", r: "2 Timothy 1:7" },
    { t: "Commit your work to the Lord, and your plans will be established.", r: "Proverbs 16:3" },
    { t: "He heals the brokenhearted and binds up their wounds.", r: "Psalm 147:3" },
    { t: "But seek first the kingdom of God and his righteousness, and all these things will be added to you.", r: "Matthew 6:33" },
    { t: "The name of the Lord is a strong tower; the righteous man runs into it and is safe.", r: "Proverbs 18:10" },
    { t: "Cast your burden on the Lord, and he will sustain you.", r: "Psalm 55:22" },
    { t: "Therefore, if anyone is in Christ, he is a new creation. The old has passed away; behold, the new has come.", r: "2 Corinthians 5:17" }
  ];

  function showVerse() {
    var i = Math.floor(Math.random() * VERSES.length);
    if (VERSES.length > 1 && i === lastVerse) i = (i + 1) % VERSES.length;
    lastVerse = i;

    verseText.textContent = "\u201C" + VERSES[i].t + "\u201D";
    verseRef.textContent = VERSES[i].r;

    verseToast.hidden = false;
    verseToast.classList.remove("is-leaving");
    verseToast.style.animation = "none";
    void verseToast.offsetWidth;
    verseToast.style.animation = "";
  }

  document.getElementById("verseBtn").addEventListener("click", showVerse);

  verseClose.addEventListener("click", function () {
    verseToast.classList.add("is-leaving");
    setTimeout(function () {
      verseToast.hidden = true;
      verseToast.classList.remove("is-leaving");
    }, 200);
  });

  /* ---------------------------------------------------------------- *
   * Boot
   * ---------------------------------------------------------------- */

  function cleanDocs(list) {
    return list
      .filter(function (d) { return d && typeof d.id === "string" && typeof d.html === "string"; })
      .map(function (d) {
        return {
          id: d.id,
          title: d.title ? String(d.title).slice(0, 120) : "Untitled document",
          html: sanitizeHtml(d.html),
          updatedAt: typeof d.updatedAt === "number" ? d.updatedAt : Date.now(),
          words: typeof d.words === "number" ? d.words : 0,
          zoom: typeof d.zoom === "number" ? d.zoom : 100
        };
      });
  }

  // a saved address and a saved device can both be ahead of each other — keep the newest of each
  function mergeDocs(primary, saved) {
    var byId = {};
    saved.forEach(function (d) { byId[d.id] = d; });
    primary.forEach(function (d) {
      var prev = byId[d.id];
      if (!prev || (d.updatedAt || 0) >= (prev.updatedAt || 0)) byId[d.id] = d;
    });
    return Object.keys(byId).map(function (key) { return byId[key]; });
  }

  function boot(saved) {
    var incoming = readHash();
    var fromLink = incoming && incoming.library && Array.isArray(incoming.library.docs) ? incoming.library : null;
    var fromDevice = saved && Array.isArray(saved.docs) ? saved : null;

    if (fromLink) {
      state.docs = cleanDocs(fromLink.docs);
      if (fromDevice) state.docs = mergeDocs(state.docs, cleanDocs(fromDevice.docs));
      state.activeId = fromLink.activeId || null;
      initTheme(fromLink.theme || (fromDevice && fromDevice.theme));
    } else if (fromDevice) {
      state.docs = cleanDocs(fromDevice.docs);
      state.activeId = fromDevice.activeId || null;
      initTheme(fromDevice.theme);
    } else {
      initTheme(null);
    }

    var openedShared = importSharedDoc();

    if (!state.docs.length) {
      state.docs.push({ id: uid(), title: "Untitled document", html: "", updatedAt: Date.now(), words: 0 });
      persist();
    }

    if (!openedShared) {
      var target = activeDoc() ? state.activeId : state.docs.slice().sort(function (a, b) {
        return (b.updatedAt || 0) - (a.updatedAt || 0);
      })[0].id;
      state.activeId = target;
    }

    openDoc(state.activeId);
    paintFontSelect(fontFamily.value);
    libraryView.hidden = true;
    saveState.textContent = savePhrase();
  }

  deviceLoad().then(boot, function () { boot(null); });

  function flushToDevice() {
    clearTimeout(autosaveTimer);
    clearTimeout(deviceTimer);
    saveNow();
    deviceSaveNow();
  }

  window.addEventListener("beforeunload", flushToDevice);
  window.addEventListener("pagehide", flushToDevice);

  window.addEventListener("hashchange", function () {
    if (importSharedDoc()) openDoc(state.activeId);
  });
})();
