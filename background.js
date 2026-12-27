const MENU_ID = "translate-fi";

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: MENU_ID,
    title: "Translate to Finnish",
    contexts: ["selection"],
  });
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId !== MENU_ID || !tab?.id) return;
  chrome.tabs
    .sendMessage(tab.id, { type: "show", text: info.selectionText }, { frameId: info.frameId ?? 0 })
    .catch(() => {}); // page has no content script (e.g. chrome:// pages)
});

// Unofficial Google Translate endpoint: no API key, but no guarantees either.
async function translate(text) {
  const params = new URLSearchParams({ client: "gtx", sl: "auto", tl: "fi", dt: "t" });
  const res = await fetch(`https://translate.googleapis.com/translate_a/single?${params}`, {
    method: "POST",
    body: new URLSearchParams({ q: text }),
  });
  if (!res.ok) throw new Error(`Translation failed (HTTP ${res.status})`);
  const data = await res.json();
  return data[0].map((part) => part[0]).join("");
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg.type !== "translate") return;
  translate(msg.text).then(
    (translation) => sendResponse({ translation }),
    (err) => sendResponse({ error: err.message })
  );
  return true; // keep the channel open for the async reply
});
