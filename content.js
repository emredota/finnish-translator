(() => {
  const MAX_CHARS = 3000;
  let host = null;
  let requestId = 0;
  let lastRect = null;

  function close() {
    requestId++;
    host?.remove();
    host = null;
  }

  // Shadow DOM keeps the page's CSS from breaking our popup, and vice versa.
  function mount(rect) {
    close();
    host = document.createElement("div");
    host.style.cssText = "all:initial; position:fixed; z-index:2147483647;";
    const root = host.attachShadow({ mode: "open" });
    root.innerHTML = `<style>
      button, .box { font: 14px/1.45 system-ui, sans-serif; border-radius: 8px;
        box-shadow: 0 4px 16px rgba(0,0,0,.3); }
      button { background:#003580; color:#fff; border:0; padding:5px 10px; cursor:pointer; font-weight:600; }
      .box { background:#fff; color:#111; border:1px solid #ccc; padding:10px 12px;
        width:max-content; max-width:min(340px, 90vw); max-height:40vh; overflow:auto;
        white-space:pre-wrap; }
    </style>`;
    document.documentElement.appendChild(host);
    place(rect);
    return root;
  }

  // Put the popup below the selection, or above it if there is no room.
  function place(rect) {
    const { offsetWidth: w, offsetHeight: h } = host.shadowRoot.lastElementChild;
    let top = rect.bottom + 6;
    if (top + h > innerHeight) top = rect.top - h - 6;
    host.style.left = `${Math.max(4, Math.min(rect.left, innerWidth - w - 8))}px`;
    host.style.top = `${Math.max(4, top)}px`;
  }

  function showButton(text, rect) {
    const root = mount(rect);
    const button = document.createElement("button");
    button.textContent = "FI";
    button.title = "Translate to Finnish";
    button.addEventListener("mousedown", (e) => e.preventDefault()); // keep the selection
    button.addEventListener("click", () => showTranslation(text, rect));
    root.appendChild(button);
    place(rect);
  }

  async function showTranslation(text, rect) {
    const root = mount(rect);
    const box = document.createElement("div");
    box.className = "box";
    box.textContent = "Käännetään…";
    root.appendChild(box);
    place(rect);

    const id = requestId;
    let result;
    if (text.length > MAX_CHARS) {
      result = { error: `Selection is too long (max ${MAX_CHARS} characters).` };
    } else {
      try {
        result = await chrome.runtime.sendMessage({ type: "translate", text });
      } catch {
        result = { error: "Extension was reloaded. Refresh this page." };
      }
    }
    if (id !== requestId) return; // popup was closed or replaced meanwhile
    box.textContent = result.translation ?? result.error;
    place(rect);
  }

  function currentSelection() {
    const sel = getSelection();
    const text = sel.toString().trim();
    if (!text || !sel.rangeCount) return null;
    return { text, rect: sel.getRangeAt(0).getBoundingClientRect() };
  }

  document.addEventListener("mouseup", (e) => {
    if (e.button !== 0 || (host && e.composedPath().includes(host))) return;
    setTimeout(() => { // let the browser finish updating the selection
      const s = currentSelection();
      if (!s) return close();
      lastRect = s.rect;
      showButton(s.text, s.rect);
    }, 0);
  });

  document.addEventListener("mousedown", (e) => {
    if (host && !e.composedPath().includes(host)) close();
  });
  document.addEventListener("keydown", (e) => e.key === "Escape" && close());
  addEventListener("scroll", (e) => e.target !== host && close(), { passive: true });

  chrome.runtime.onMessage.addListener((msg) => {
    if (msg.type !== "show") return;
    const rect = currentSelection()?.rect ?? lastRect ?? { left: 20, top: 20, bottom: 20 };
    showTranslation(msg.text.trim(), rect);
  });
})();
