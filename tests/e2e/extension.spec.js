const { test, expect, chromium } = require("@playwright/test");
const http = require("node:http");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

test.describe.configure({ mode: "serial" });

const extensionPath = process.env.TABBYSELECT_EXTENSION_PATH
  ? path.resolve(process.env.TABBYSELECT_EXTENSION_PATH)
  : path.resolve(__dirname, "../../src");
const docsPath = path.resolve(__dirname, "../../docs");
const expectedCopyright =
  "Copyright (c) 2026 apricot.personal.labo. All rights reserved.";
let context;
let worker;
let extensionId;
let server;
let port;
let frameServer;
let framePort;
let userDataDir;

function frameMarkup() {
  return `<button id="frameBefore">Before</button>
    <select id="frameSelect"><option>Initial</option><option>Alpha</option><option>Target</option></select>
    <button id="frameAfter">After</button>`;
}

function framesPageMarkup() {
  const srcdoc = frameMarkup().replace(/&/g, "&amp;").replace(/"/g, "&quot;");
  return `<!doctype html><html><body>
    <button id="parentBefore">Parent before</button>
    <iframe name="same" src="/frames/select"></iframe>
    <iframe name="cross" src="http://127.0.0.1:${framePort}/frames/select"></iframe>
    <iframe name="nestedParent" src="/frames/nested"></iframe>
    <iframe name="blank"></iframe>
    <iframe name="srcdoc" srcdoc="${srcdoc}"></iframe>
    <button id="parentAfter">Parent after</button>
    <script>document.querySelector('[name="blank"]').contentDocument.body.innerHTML =
      ${JSON.stringify(frameMarkup())};</script>
  </body></html>`;
}

async function openFrameSuggestion(frame) {
  await frame.locator("#frameBefore").click();
  await expect.poll(async () => {
    await frame.locator("#frameBefore").focus();
    await frame.locator("#frameSelect").focus();
    await frame.locator("#frameSelect").press("Home");
    return frame.evaluate(() => {
      const host = document.querySelector("[data-tabby-select-host]");
      return Boolean(host && !host.shadowRoot.querySelector(".root").hidden);
    });
  }).toBe(true);
}

function pageMarkup() {
  const options = Array.from(
    { length: 60 },
    (_, index) => `<option>Option ${String(index + 1).padStart(2, "0")}</option>`
  ).join("");

  return `<!doctype html>
    <html>
      <head>
        <meta charset="utf-8">
        <title>TabbySelect E2E</title>
        <style>
          tabby-select-root *, tabby-select-root li {
            color: rgb(255, 0, 0) !important;
            font-size: 40px !important;
          }
        </style>
      </head>
      <body>
        <select id="positiveSelect" tabindex="1">
          <option>Initial</option><option>Target</option>
        </select>
        <button id="positiveTarget" tabindex="2">Positive target</button>
        <button id="before">Before</button>
        <select id="many" style="position:fixed;right:2px;bottom:2px;width:260px">${options}</select>
        <select id="second"><option>Second A</option><option>Second B</option></select>
        <button id="after">After</button>
        <select id="skipSelect"><option>Initial</option><option>Target</option></select>
        <fieldset disabled><button id="fieldsetDisabled">Disabled</button></fieldset>
        <div inert><button id="inertButton">Inert</button></div>
        <button id="skipTarget">Skip target</button>
        <select id="optionStates">
          <option value=""></option>
          <option disabled>Disabled option</option>
          <optgroup label="Disabled group" disabled>
            <option>Disabled group option</option>
          </optgroup>
          <option selected>Enabled option</option>
        </select>
        <button id="optionStatesAfter">After option states</button>
        <select id="radioSelect"><option>Initial</option><option>Target</option></select>
        <input id="radioFirst" type="radio" name="choice" />
        <input id="radioChecked" type="radio" name="choice" checked />
        <input id="radioThird" type="radio" name="choice" />
        <button id="radioAfter">After radio group</button>
        <script>
          window.eventCounts = { input: 0, change: 0 };
          window.optionStateEvents = { input: 0, change: 0 };
          const select = document.getElementById("many");
          select.addEventListener("input", () => window.eventCounts.input += 1);
          select.addEventListener("change", () => window.eventCounts.change += 1);
          const optionStates = document.getElementById("optionStates");
          optionStates.addEventListener("input", () => window.optionStateEvents.input += 1);
          optionStates.addEventListener("change", () => window.optionStateEvents.change += 1);
        </script>
      </body>
    </html>`;
}

function searchPageMarkup() {
  return `<!doctype html><html><body>
    <button id="searchBefore">Before</button>
    <select id="searchSelect">
      <option>Initial</option><option>Japan</option><option>Panama</option>
      <option>Japanese</option><option>New Japan</option><option value=""></option>
      <option disabled>Japan disabled</option>
      <optgroup label="Disabled" disabled><option>Japan grouped</option></optgroup>
    </select>
    <button id="searchAfter">After</button>
    <script>
      window.searchEvents = { input: 0, change: 0 };
      for (const type of ['input', 'change']) {
        document.getElementById('searchSelect').addEventListener(type, () => window.searchEvents[type]++);
      }
    </script>
  </body></html>`;
}

function unicodePageMarkup() {
  return `<!doctype html><html><body>
    <button id="unicodeBefore">Before</button>
    <select id="unicodeSelect">
      <option>Initial</option><option>日本</option><option>日本語</option><option>東京日本</option>
      <option>にほん</option><option>ニホン</option><option>ＡＢＣ</option><option>ABC</option>
      <option>１２３</option><option>😀日本</option><option disabled>日本 disabled</option>
      <optgroup disabled label="Disabled"><option>日本 grouped</option></optgroup>
    </select>
    <button id="unicodeAfter">After</button>
    <script>
      window.unicodeEvents = { input: 0, change: 0 };
      for (const type of ['input', 'change']) {
        document.getElementById('unicodeSelect').addEventListener(type, () => window.unicodeEvents[type]++);
      }
    </script>
  </body></html>`;
}

async function openUnicodeSearch(page, mode = "prefix") {
  await setSettings({ searchMode: mode, urlFilterEnabled: true, urlAllowPatterns: "", manualEnabledOverride: true });
  await page.goto(`http://127.0.0.1:${port}/allowed/ime`);
  await page.locator("#unicodeBefore").click();
  await page.locator("#unicodeSelect").focus();
  await page.keyboard.press("Home");
  await expect(page.locator("[data-tabby-select-host] .query")).toBeFocused();
}

async function setSettings(settings) {
  await worker.evaluate((value) => chrome.storage.local.set(value), settings);
}

async function openFocusedSelectSearch(page) {
  await page.keyboard.press("Home");
  await page.waitForFunction(() => {
    const host = document.querySelector("[data-tabby-select-host]");
    const root = host && host.shadowRoot.querySelector(".root");
    return root && !root.hidden;
  });
}

test.beforeAll(async () => {
  const handleRequest = (request, response) => {
    const supportFiles = {
      "/support/index.html": ["index.html", "text/html; charset=utf-8"],
      "/support/manual.html": ["manual.html", "text/html; charset=utf-8"],
      "/support/privacy.html": ["privacy.html", "text/html; charset=utf-8"],
      "/support/styles.css": ["styles.css", "text/css; charset=utf-8"],
      "/support/site.js": ["site.js", "text/javascript; charset=utf-8"],
      "/support/assets/icon-128.png": ["assets/icon-128.png", "image/png"]
    };
    const pathname = new URL(request.url, "http://127.0.0.1").pathname;
    if (pathname === "/allowed/picker-csp") {
      response.writeHead(200, {
        "content-type": "text/html; charset=utf-8",
        "content-security-policy": "default-src 'self'; script-src 'none'; style-src 'self'"
      });
      response.end(searchPageMarkup());
      return;
    }
    if (pathname === "/allowed/autofocus") {
      response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      response.end('<!doctype html><html><body><button id="before">Before</button>' +
        '<select id="autoSelect" autofocus><option>A</option><option>B</option></select></body></html>');
      return;
    }
    if (pathname === "/allowed/ime") {
      response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      response.end(unicodePageMarkup());
      return;
    }
    if (pathname === "/allowed/search") {
      response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      response.end(searchPageMarkup());
      return;
    }
    if (pathname.endsWith("/frames")) {
      response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      response.end(framesPageMarkup());
      return;
    }
    if (pathname.startsWith("/frames/")) {
      response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      response.end(`<!doctype html><html><body>${frameMarkup()}${pathname === "/frames/nested"
        ? '<iframe name="nested" src="/frames/select"></iframe>' : ""}</body></html>`);
      return;
    }
    const supportFile = supportFiles[pathname];
    if (supportFile) {
      response.writeHead(200, { "content-type": supportFile[1] });
      response.end(fs.readFileSync(path.join(docsPath, supportFile[0])));
      return;
    }

    response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    response.end(pageMarkup());
  };
  frameServer = http.createServer(handleRequest);
  await new Promise((resolve) => frameServer.listen(0, "127.0.0.1", resolve));
  framePort = frameServer.address().port;
  server = http.createServer(handleRequest);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  port = server.address().port;
  userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), "tabby-select-e2e-"));

  context = await chromium.launchPersistentContext(userDataDir, {
    channel: "chromium",
    headless: true,
    locale: "fr-FR",
    viewport: { width: 800, height: 600 },
    args: [
      `--disable-extensions-except=${extensionPath}`,
      `--load-extension=${extensionPath}`
    ]
  });

  let workers = context.serviceWorkers();
  if (!workers.length) {
    await context.waitForEvent("serviceworker");
    workers = context.serviceWorkers();
  }
  worker = workers.find((candidate) => candidate.url().endsWith("/background.js"));
  if (!worker) {
    throw new Error("TabbySelect service worker did not load");
  }
  extensionId = new URL(worker.url()).host;
});

test.afterAll(async () => {
  if (context) {
    await context.close();
  }
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  if (frameServer) {
    await new Promise((resolve) => frameServer.close(resolve));
  }
  if (userDataDir) {
    fs.rmSync(userDataDir, { recursive: true, force: true });
  }
});

test("opens a localized welcome tab on installation with settings, manual, and close actions", async () => {
  const url = `chrome-extension://${extensionId}/welcome.html`;
  await expect.poll(() => context.pages().filter((page) => page.url() === url).length).toBe(1);
  const welcome = context.pages().find((page) => page.url() === url);
  const stored = await worker.evaluate(() => chrome.storage.local.get(null));
  await expect(welcome).toHaveTitle("Welcome to TabbySelect");
  await expect(welcome.locator("html")).toHaveAttribute("lang", "en");
  await expect(welcome.getByRole("heading", { level: 1 })).toHaveText("TabbySelect is ready");
  await expect(welcome.locator(".welcome-steps li")).toHaveCount(3);
  await expect(welcome.locator('[data-i18n="welcomeSettingsText"]')).toContainText("You can start using TabbySelect right away");
  await expect(welcome.getByRole("link", { name: "View the manual" }))
    .toHaveAttribute("href", "https://apricotpersonallabo.github.io/tabbyselect/manual.html");
  await welcome.screenshot({ path: path.join(os.tmpdir(), "tabbyselect-welcome.png"), fullPage: true });
  await welcome.setViewportSize({ width: 360, height: 740 });
  expect(await welcome.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await welcome.screenshot({ path: path.join(os.tmpdir(), "tabbyselect-welcome-mobile.png"), fullPage: true });
  const opened = context.waitForEvent("page", {
    predicate: (page) => page.url().endsWith("/options.html") || page.url() === ""
  });
  await welcome.getByRole("button", { name: "Open settings", exact: true }).click();
  const options = await opened;
  await expect(options).toHaveURL(`chrome-extension://${extensionId}/options.html`);
  await expect(options.locator("#importSettings")).toBeEnabled();
  expect(await worker.evaluate(() => chrome.storage.local.get(null))).toEqual(stored);
  await options.close();
  const closed = welcome.waitForEvent("close");
  await welcome.getByRole("button", { name: "Close", exact: true }).click();
  await closed;
  expect(context.pages().filter((page) => page.url() === url)).toHaveLength(0);
});

test("exports and restores all portable settings from a TOML download", async () => {
  const patterns = '  https://example.com/日本語/*  \n\nhttps://example.org/"quote"/*';
  await setSettings({ urlFilterEnabled: false, urlAllowPatterns: patterns,
    searchMode: "prefix", showSuggestionsOnMouseFocus: false, moveFocusAfterEnter: false,
    manualEnabledOverride: false, debugLogEnabled: true });
  const options = await context.newPage();
  await options.goto(`chrome-extension://${extensionId}/options.html`);
  const exportButton = options.getByRole("button", { name: "Export", exact: true });
  await expect(exportButton).toBeEnabled();
  const downloaded = options.waitForEvent("download");
  await exportButton.click();
  const download = await downloaded;
  expect(download.suggestedFilename()).toBe("tabbyselect-settings.toml");
  const downloadPath = await download.path();
  const toml = fs.readFileSync(downloadPath, "utf8");
  expect(toml).toBe('# TabbySelect settings\nurl_filter_enabled = false\n' +
    'url_allow_patterns = ["https://example.com/日本語/*","https://example.org/\\"quote\\"/*"]\n' +
    'search_mode = "prefix"\nshow_suggestions_on_mouse_focus = false\nmove_focus_after_enter = false\n');
  await expect(options.locator("#status")).toHaveText("Settings exported.");
  await options.screenshot({ path: path.join(os.tmpdir(), "tabbyselect-settings-file.png"), fullPage: true });
  await setSettings({ urlFilterEnabled: true, urlAllowPatterns: "", searchMode: "contains",
    showSuggestionsOnMouseFocus: true, moveFocusAfterEnter: true, manualEnabledOverride: true, debugLogEnabled: false });
  await options.reload();
  const chooser = options.waitForEvent("filechooser");
  await options.getByRole("button", { name: "Import", exact: true }).click();
  await (await chooser).setFiles(downloadPath);
  await expect(options.locator("#status")).toHaveText("Settings imported and saved.");
  expect(await worker.evaluate(() => chrome.storage.local.get(null))).toMatchObject({
    urlFilterEnabled: false, urlAllowPatterns: 'https://example.com/日本語/*\nhttps://example.org/"quote"/*',
    searchMode: "prefix", showSuggestionsOnMouseFocus: false, moveFocusAfterEnter: false,
    manualEnabledOverride: true, debugLogEnabled: false
  });
  await expect(options.locator("#urlAllowPatterns")).toBeDisabled();
  await expect(options.locator("#searchModePrefix")).toBeChecked();
  await expect(options.locator("#showSuggestionsOnMouseFocus")).not.toBeChecked();
  await expect(options.locator("#moveFocusAfterEnter")).not.toBeChecked();
  await options.reload();
  await expect(options.locator("#urlFilterEnabled")).not.toBeChecked();
  await expect(options.locator("#searchModePrefix")).toBeChecked();
  await options.close();
});

test("partially imports settings and updates open frames", async () => {
  const pattern = "https://unrelated.example/*";
  await setSettings({ urlFilterEnabled: true, urlAllowPatterns: pattern, searchMode: "prefix",
    showSuggestionsOnMouseFocus: true, moveFocusAfterEnter: true, manualEnabledOverride: true, debugLogEnabled: false });
  const page = await context.newPage();
  await page.goto(`http://127.0.0.1:${port}/blocked/frames`);
  const options = await context.newPage();
  await options.goto(`chrome-extension://${extensionId}/options.html`);
  await expect(options.locator("#importSettings")).toBeEnabled();
  await options.locator("#importFile").setInputFiles({ name: "partial.toml", mimeType: "application/toml",
    buffer: Buffer.from("url_filter_enabled = false\nmanualEnabledOverride = false\ndebugLogEnabled = true\n") });
  await expect(options.locator("#status")).toHaveText("Settings imported and saved.");
  expect(await worker.evaluate(() => chrome.storage.local.get(null))).toMatchObject({
    urlFilterEnabled: false, urlAllowPatterns: pattern, searchMode: "prefix",
    showSuggestionsOnMouseFocus: true, manualEnabledOverride: true, debugLogEnabled: false
  });
  await page.bringToFront();
  for (const name of ["same", "cross", "nested", "blank", "srcdoc"]) {
    await openFrameSuggestion(page.frame({ name }));
  }
  await options.close();
  await page.close();
});

test("waits for pending autosaves and blocks editing during import", async () => {
  await setSettings({ urlFilterEnabled: true, urlAllowPatterns: "https://saved.example/*",
    searchMode: "contains", showSuggestionsOnMouseFocus: true });
  const options = await context.newPage();
  await options.goto(`chrome-extension://${extensionId}/options.html`);
  await expect(options.locator("#importSettings")).toBeEnabled();
  await options.evaluate(() => {
    const original = chrome.storage.local.set.bind(chrome.storage.local);
    window.settingsWrites = [];
    chrome.storage.local.set = (patch, callback) => {
      window.settingsWrites.push(patch);
      if (window.settingsWrites.length === 1) {
        window.releaseSave = () => original(patch, callback);
      } else {
        original(patch, callback);
      }
    };
  });
  await options.locator("#showSuggestionsOnMouseFocus").uncheck();
  await options.locator("#importFile").setInputFiles({ name: "pending.toml", mimeType: "application/toml",
    buffer: Buffer.from("show_suggestions_on_mouse_focus = true\nsearch_mode = \"prefix\"\n") });
  for (const selector of ["#exportSettings", "#importSettings", "#urlFilterEnabled",
    "#urlAllowPatterns", "#searchModePrefix", "#showSuggestionsOnMouseFocus", "#moveFocusAfterEnter"]) {
    await expect(options.locator(selector)).toBeDisabled();
  }
  expect(await options.evaluate(() => window.settingsWrites)).toEqual([{ showSuggestionsOnMouseFocus: false }]);
  await options.evaluate(() => window.releaseSave());
  await expect(options.locator("#status")).toHaveText("Settings imported and saved.");
  expect(await options.evaluate(() => window.settingsWrites)).toEqual([
    { showSuggestionsOnMouseFocus: false }, { showSuggestionsOnMouseFocus: true, searchMode: "prefix" }
  ]);
  expect(await worker.evaluate(() => chrome.storage.local.get(["showSuggestionsOnMouseFocus", "searchMode"])))
    .toEqual({ showSuggestionsOnMouseFocus: true, searchMode: "prefix" });
  await expect(options.locator("#urlAllowPatterns")).toBeEnabled();
  await options.close();
});

test("keeps saved settings on invalid imports, cancellation, and storage errors", async () => {
  await setSettings({ urlFilterEnabled: false, urlAllowPatterns: "https://saved.example/*",
    searchMode: "contains", showSuggestionsOnMouseFocus: true });
  const before = await worker.evaluate(() => chrome.storage.local.get(null));
  const options = await context.newPage();
  await options.goto(`chrome-extension://${extensionId}/options.html`);
  await expect(options.locator("#importSettings")).toBeEnabled();
  const upload = async (text) => options.locator("#importFile").setInputFiles({
    name: "settings.toml", mimeType: "application/toml", buffer: Buffer.from(text)
  });
  for (const text of ["", "not TOML", "unknown = true", 'search_mode = "prefix"\nurl_filter_enabled = 42',
    "url_filter_enabled = true\nurl_filter_enabled = false"]) {
    await upload(text);
    await expect(options.locator("#status")).toHaveText("Could not import the settings file. Check its contents and try again.");
    await expect(options.locator("#importFile")).toHaveValue("");
    expect(await worker.evaluate(() => chrome.storage.local.get(null))).toEqual(before);
  }
  await options.locator("#importFile").setInputFiles([]);
  expect(await worker.evaluate(() => chrome.storage.local.get(null))).toEqual(before);
  await options.evaluate(() => {
    window.originalSettingsSet = chrome.storage.local.set;
    chrome.storage.local.set = () => { throw new Error("Storage unavailable"); };
  });
  await upload('search_mode = "prefix"');
  await expect(options.locator("#status")).toHaveText("Could not import the settings file. Check its contents and try again.");
  expect(await worker.evaluate(() => chrome.storage.local.get(null))).toEqual(before);
  await expect(options.locator("#searchModeContains")).toBeChecked();
  await options.evaluate(() => { chrome.storage.local.set = window.originalSettingsSet; });
  await upload('search_mode = "prefix"');
  await expect(options.locator("#status")).toHaveText("Settings imported and saved.");
  await expect(options.locator("#searchModePrefix")).toBeChecked();
  await options.evaluate(() => { URL.createObjectURL = () => { throw new Error("Download unavailable"); }; });
  await options.locator("#exportSettings").click();
  await expect(options.locator("#status")).toHaveText("Failed to export settings.");
  await expect(options.locator("#exportSettings")).toBeEnabled();
  await options.close();
});

test("defaults URL filtering off and preserves patterns across checkbox changes", async () => {
  const pattern = "https://saved.example/*";
  await setSettings({ urlAllowPatterns: pattern, manualEnabledOverride: true });
  await worker.evaluate(() => chrome.storage.local.remove("urlFilterEnabled"));
  const options = await context.newPage();
  await options.goto(`chrome-extension://${extensionId}/options.html`);
  const checkbox = options.getByRole("checkbox", { name: "Enable URL filter" });
  const patterns = options.locator("#urlAllowPatterns");
  await expect(checkbox).toBeEnabled();
  await expect(checkbox).not.toBeChecked();
  await expect(patterns).toBeDisabled();
  await expect(patterns).toHaveValue(pattern);
  await checkbox.check();
  await expect(patterns).toBeEnabled();
  await expect(options.locator("#status")).toHaveText("Settings saved.");
  await options.reload();
  await expect(checkbox).toBeChecked();
  await expect(patterns).toBeEnabled();
  await checkbox.uncheck();
  await expect(options.locator("#status")).toHaveText("Settings saved.");
  await options.reload();
  await expect(checkbox).not.toBeChecked();
  await expect(patterns).toBeDisabled();
  await expect(patterns).toHaveValue(pattern);
  expect(await worker.evaluate(() => chrome.storage.local.get(["urlFilterEnabled", "urlAllowPatterns"])))
    .toEqual({ urlFilterEnabled: false, urlAllowPatterns: pattern });
  await checkbox.check();
  await expect(patterns).toBeEnabled();
  await expect(patterns).toHaveValue(pattern);
  await options.close();
});

test("synchronizes URL filtering across frames, popup, and toolbar icons", async () => {
  await setSettings({ urlFilterEnabled: true, urlAllowPatterns: "https://other.example/*",
    manualEnabledOverride: true });
  const page = await context.newPage();
  await page.goto(`http://127.0.0.1:${port}/blocked/frames`);
  await page.evaluate(() => {
    const select = document.createElement("select");
    select.id = "parentSelect";
    select.add(new Option("Initial"));
    select.add(new Option("Target"));
    document.body.appendChild(select);
  });
  const popup = await context.newPage();
  await popup.goto(`chrome-extension://${extensionId}/popup.html`);
  await page.bringToFront();
  const tabId = await worker.evaluate(async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    globalThis.originalSetIcon = chrome.action.setIcon;
    globalThis.testIconPaths = {};
    chrome.action.setIcon = (details, ...args) => {
      globalThis.testIconPaths[details.tabId] = details.path[16];
      return globalThis.originalSetIcon.call(chrome.action, details, ...args);
    };
    return tab.id;
  });
  try {
    for (const urlFilterEnabled of [false, true, false]) {
      await setSettings({ urlFilterEnabled });
      if (urlFilterEnabled) {
        await expect(popup.locator("#iconToggleEnabled")).toBeDisabled();
        await expect(popup.locator("#iconToggleEnabled")).not.toBeChecked();
        await expect(page.locator("[data-tabby-select-host]")).toHaveCount(0);
      } else {
        await expect(popup.locator("#iconToggleEnabled")).toBeEnabled();
        await expect(popup.locator("#iconToggleEnabled")).toBeChecked();
        await page.locator("#parentBefore").click();
        await page.locator("#parentSelect").focus();
        await expect(page.locator("[data-tabby-select-host] .query")).toBeFocused();
      }
      await expect.poll(() => worker.evaluate((id) => globalThis.testIconPaths[id], tabId))
        .toBe(urlFilterEnabled ? "icons/off-16.png" : "icons/on-16.png");
      for (const name of ["same", "cross", "nested", "blank", "srcdoc"]) {
        const frame = page.frame({ name });
        if (urlFilterEnabled) {
          await expect(frame.locator("[data-tabby-select-host]")).toHaveCount(0);
        } else {
          await openFrameSuggestion(frame);
        }
      }
    }
    await setSettings({ manualEnabledOverride: false });
    await expect(popup.locator("#iconToggleEnabled")).not.toBeChecked();
    await expect(popup.locator("#iconToggleEnabled")).toBeEnabled();
    for (const name of ["same", "cross", "nested", "blank", "srcdoc"]) {
      await expect(page.frame({ name }).locator("[data-tabby-select-host]")).toHaveCount(0);
    }
  } finally {
    await worker.evaluate(() => {
      chrome.action.setIcon = globalThis.originalSetIcon;
      delete globalThis.originalSetIcon;
      delete globalThis.testIconPaths;
    });
    await popup.close();
    await page.close();
  }
});

test("opens suggestions immediately on keyboard focus and reopens after Escape", async () => {
  await setSettings({ searchMode: "prefix", showSuggestionsOnMouseFocus: true,
    manualEnabledOverride: true, urlFilterEnabled: true, urlAllowPatterns: "" });
  const page = await context.newPage();
  await page.goto(`http://127.0.0.1:${port}/allowed/search`);
  await page.locator("#searchBefore").click();
  await page.keyboard.press("Tab");
  const input = page.locator("[data-tabby-select-host] .query");
  const root = page.locator("[data-tabby-select-host] .root");
  await expect(input).toBeFocused();
  await expect(root).toBeVisible();
  await expect(input).toHaveValue("");
  await expect(page.locator("#searchSelect")).toHaveJSProperty("selectedIndex", 0);
  expect(await page.evaluate(() => window.searchEvents)).toEqual({ input: 0, change: 0 });
  await page.keyboard.press("Escape");
  await expect(root).toBeHidden();
  await expect(page.locator("#searchSelect")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(root).toBeHidden();
  await page.keyboard.press("j");
  await expect(input).toBeFocused();
  await expect(input).toHaveValue("j");
  await page.close();
});

test("allows native mouse select when setting is off; clicks reopen when on", async () => {
  await setSettings({ showSuggestionsOnMouseFocus: false, manualEnabledOverride: true,
    urlFilterEnabled: true, urlAllowPatterns: "" });
  const page = await context.newPage();
  await page.goto(`http://127.0.0.1:${port}/allowed/search`);
  const select = page.locator("#searchSelect");
  const root = page.locator("[data-tabby-select-host] .root");
  await select.click();
  await expect(select).toBeFocused();
  await expect(root).toBeHidden();
  await page.keyboard.press("Escape");
  await setSettings({ showSuggestionsOnMouseFocus: true });
  await select.click();
  await expect(page.locator("[data-tabby-select-host] .query")).toBeFocused();
  await expect(root).toBeVisible();
  await expect.poll(() => select.evaluate((el) => el.matches(":open"))).toBe(false);
  await page.keyboard.press("Escape");
  await expect(root).toBeHidden();
  await select.click();
  await expect(root).toBeVisible();
  await page.close();
});

test("clicking suggestions commits once and preserves selection on open", async () => {
  await setSettings({ showSuggestionsOnMouseFocus: true, manualEnabledOverride: true,
    urlFilterEnabled: true, urlAllowPatterns: "" });
  const page = await context.newPage();
  await page.goto(`http://127.0.0.1:${port}/allowed/search`);
  const select = page.locator("#searchSelect");
  await select.click();
  expect(await page.evaluate(() => window.searchEvents)).toEqual({ input: 0, change: 0 });
  await page.locator("[data-tabby-select-host] .item").filter({ hasText: /^Japan$/ }).click();
  await expect(select).toHaveJSProperty("selectedIndex", 1);
  expect(await page.evaluate(() => window.searchEvents)).toEqual({ input: 1, change: 1 });
  await expect(page.locator("[data-tabby-select-host] .root")).toBeHidden();
  await page.close();
});

test("keeps programmatic focus after user interaction independent of mouse preference", async () => {
  await setSettings({ showSuggestionsOnMouseFocus: false, manualEnabledOverride: true,
    urlFilterEnabled: true, urlAllowPatterns: "" });
  const page = await context.newPage();
  await page.goto(`http://127.0.0.1:${port}/allowed/search`);
  const select = page.locator("#searchSelect");
  const input = page.locator("[data-tabby-select-host] .query");
  await page.locator("#searchBefore").click();
  await select.focus();
  await expect(input).toBeFocused();
  await page.close();
});

test("opens on a first real touch even when mouse suggestions are disabled", async () => {
  await setSettings({ showSuggestionsOnMouseFocus: false, manualEnabledOverride: true,
    urlFilterEnabled: true, urlAllowPatterns: "", debugLogEnabled: true });
  const page = await context.newPage();
  const ready = page.waitForEvent("console", {
    predicate: (message) => message.text().includes("feature runtime enabled")
  });
  await page.goto(`http://127.0.0.1:${port}/allowed/search`);
  await ready;
  const cdp = await context.newCDPSession(page);
  await cdp.send("Emulation.setTouchEmulationEnabled", { enabled: true });
  const bounds = await page.locator("#searchSelect").boundingBox();
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart",
    touchPoints: [{ x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 }] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await expect(page.locator("[data-tabby-select-host] .query")).toBeFocused();
  await cdp.detach();
  await page.close();
  await setSettings({ debugLogEnabled: false });
});

test("does not reopen on option, setting, or window events alone", async () => {
  await setSettings({ showSuggestionsOnMouseFocus: true, searchMode: "prefix",
    manualEnabledOverride: true, urlFilterEnabled: true, urlAllowPatterns: "" });
  const page = await context.newPage();
  await page.goto(`http://127.0.0.1:${port}/allowed/search`);
  const select = page.locator("#searchSelect");
  const root = page.locator("[data-tabby-select-host] .root");
  await page.locator("#searchBefore").click();
  await select.focus();
  await expect(root).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(root).toBeHidden();
  await select.evaluate((el) => el.add(new Option("Jamaica")));
  await setSettings({ searchMode: "contains" });
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await expect(root).toBeHidden();
  await page.keyboard.press("ArrowDown");
  await expect(root).toBeHidden();
  await page.keyboard.press("j");
  await expect(page.locator("[data-tabby-select-host] .query")).toHaveValue("j");
  await expect(page.locator("[data-tabby-select-host] .item"))
    .toContainText(["Japan", "Japanese", "New Japan", "Jamaica"]);
  await page.close();
});

test("honors mouse toggle for clicks on labels associated with selects", async () => {
  await setSettings({ showSuggestionsOnMouseFocus: false, manualEnabledOverride: true,
    urlFilterEnabled: true, urlAllowPatterns: "" });
  const page = await context.newPage();
  await page.goto(`http://127.0.0.1:${port}/allowed/search`);
  await page.evaluate(() => {
    const label = document.createElement("label");
    label.htmlFor = "searchSelect";
    label.id = "searchLabel";
    label.textContent = "Choose value";
    document.querySelector("#searchSelect").before(label);
  });
  const root = page.locator("[data-tabby-select-host] .root");
  await page.locator("#searchLabel").click();
  await expect(root).toBeHidden();
  await setSettings({ showSuggestionsOnMouseFocus: true });
  await page.locator("#searchLabel").click();
  await expect(root).toBeVisible();
  await expect(page.locator("[data-tabby-select-host] .query")).toBeFocused();
  await page.close();
});

test("defaults unsaved mouse preference to enabled in settings UI", async () => {
  await worker.evaluate(() => chrome.storage.local.remove("showSuggestionsOnMouseFocus"));
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/options.html`);
  const checkbox = page.locator("#showSuggestionsOnMouseFocus");
  await expect(checkbox).toBeChecked();
  await checkbox.uncheck();
  await expect.poll(() => worker.evaluate(() => chrome.storage.local.get("showSuggestionsOnMouseFocus")))
    .toEqual({ showSuggestionsOnMouseFocus: false });
  await page.reload();
  await expect(checkbox).not.toBeChecked();
  await checkbox.check();
  await expect.poll(() => worker.evaluate(() => chrome.storage.local.get("showSuggestionsOnMouseFocus")))
    .toEqual({ showSuggestionsOnMouseFocus: true });
  await page.close();
});

for (const showSuggestionsOnMouseFocus of [true, false]) {
  test(`does not open for autofocus before user interaction (mouse: ${showSuggestionsOnMouseFocus})`, async () => {
    await setSettings({ manualEnabledOverride: true, urlFilterEnabled: true, urlAllowPatterns: "",
      showSuggestionsOnMouseFocus, debugLogEnabled: true });
    const page = await context.newPage();
    const ready = page.waitForEvent("console", {
      predicate: (message) => message.text().includes("feature runtime enabled")
    });
    await page.goto(`http://127.0.0.1:${port}/allowed/autofocus`);
    await ready;
    await expect(page.locator("[data-tabby-select-host] .root")).toBeHidden();
    await expect(page.locator("#autoSelect")).toBeFocused();
    await expect(page.locator("#autoSelect")).toHaveJSProperty("selectedIndex", 0);
    await page.keyboard.press("b");
    await expect(page.locator("[data-tabby-select-host] .query")).toHaveValue("b");
    const reloaded = page.waitForEvent("console", {
      predicate: (message) => message.text().includes("feature runtime enabled")
    });
    await page.reload();
    await reloaded;
    await expect(page.locator("[data-tabby-select-host] .root")).toBeHidden();
    await expect(page.locator("#autoSelect")).toBeFocused();
    await page.close();
    await setSettings({ debugLogEnabled: false });
  });

  test(`does not open for delayed programmatic focus before user interaction (mouse: ${showSuggestionsOnMouseFocus})`, async () => {
    await setSettings({ manualEnabledOverride: true, urlFilterEnabled: true, urlAllowPatterns: "",
      showSuggestionsOnMouseFocus, searchMode: "prefix", debugLogEnabled: true });
    const page = await context.newPage();
    const ready = page.waitForEvent("console", {
      predicate: (message) => message.text().includes("feature runtime enabled")
    });
    await page.goto(`http://127.0.0.1:${port}/allowed/search`);
    await ready;
    const select = page.locator("#searchSelect");
    const root = page.locator("[data-tabby-select-host] .root");
    await select.focus();
    await expect(select).toBeFocused();
    await expect(root).toBeHidden();
    await select.dispatchEvent("pointerdown", { pointerType: "touch", button: 0,
      bubbles: true, cancelable: true });
    await select.dispatchEvent("keydown", { key: "j", bubbles: true, cancelable: true });
    await select.evaluate((element) => element.add(new Option("Jamaica")));
    const updated = page.waitForEvent("console", {
      predicate: (message) => message.text().includes("activation state updated")
    });
    await setSettings({ searchMode: "contains" });
    await updated;
    await expect(root).toBeHidden();
    await expect(select).toBeFocused();
    await expect(select).toHaveJSProperty("selectedIndex", 0);
    expect(await page.evaluate(() => window.searchEvents)).toEqual({ input: 0, change: 0 });
    await page.keyboard.press("ArrowDown");
    await expect(root).toBeHidden();
    await page.keyboard.press("j");
    await expect(page.locator("[data-tabby-select-host] .query")).toHaveValue("j");
    await page.close();
    await setSettings({ debugLogEnabled: false });
  });
}

test("resets user interaction on SPA navigation without reopening for focus", async () => {
  await setSettings({ manualEnabledOverride: true, urlFilterEnabled: true, urlAllowPatterns: "",
    showSuggestionsOnMouseFocus: true, debugLogEnabled: true });
  const page = await context.newPage();
  await page.goto(`http://127.0.0.1:${port}/allowed/search`);
  const select = page.locator("#searchSelect");
  const root = page.locator("[data-tabby-select-host] .root");
  await select.click();
  await expect(root).toBeVisible();
  const navigated = page.waitForEvent("console", {
    predicate: (message) => message.text().includes("activation state updated") &&
      message.text().includes("/allowed/next")
  });
  await page.evaluate(() => history.pushState({}, "", "/allowed/next"));
  await navigated;
  await expect(root).toBeHidden();
  await page.locator("#searchBefore").focus();
  await select.focus();
  await expect(root).toBeHidden();
  await expect(select).toBeFocused();
  await page.keyboard.press("j");
  await expect(page.locator("[data-tabby-select-host] .query")).toHaveValue("j");
  await page.close();
  await setSettings({ debugLogEnabled: false });
});

test("enabling the extension alone does not reopen a focused select", async () => {
  await setSettings({ manualEnabledOverride: false, urlFilterEnabled: true, urlAllowPatterns: "" });
  const page = await context.newPage();
  await page.goto(`http://127.0.0.1:${port}/allowed/autofocus`);
  await expect(page.locator("#autoSelect")).toBeFocused();
  await expect(page.locator("[data-tabby-select-host]")).toHaveCount(0);
  await setSettings({ manualEnabledOverride: true });
  await expect(page.locator("[data-tabby-select-host]")).toHaveCount(0);
  await page.locator("#before").click();
  await page.locator("#autoSelect").focus();
  await expect(page.locator("[data-tabby-select-host] .query")).toBeFocused();
  await page.close();
});

test("skips disabled, multiple, and one-option selects on focus", async () => {
  await setSettings({ manualEnabledOverride: true, urlFilterEnabled: true, urlAllowPatterns: "" });
  const page = await context.newPage();
  await page.goto(`http://127.0.0.1:${port}/allowed/autofocus`);
  await page.keyboard.press("Escape");
  await page.evaluate(() => {
    document.querySelector("#autoSelect").blur();
    for (const markup of [
      '<select id="disabledSelect" disabled><option>A</option><option>B</option></select>',
      '<select id="multipleSelect" multiple><option>A</option><option>B</option></select>',
      '<select id="singleSelect"><option>A</option></select>'
    ]) {
      const host = document.createElement("div");
      host.innerHTML = markup;
      document.body.append(host.firstChild);
    }
  });
  for (const id of ["disabledSelect", "multipleSelect", "singleSelect"]) {
    await page.locator(`#${id}`).focus();
    await expect(page.locator("[data-tabby-select-host] .root")).toBeHidden();
  }
  await page.close();
});

test("uses contains matching when the search mode has not been saved", async () => {
  await worker.evaluate(() => chrome.storage.local.remove("searchMode"));
  await setSettings({ showSuggestionsOnMouseFocus: false });
  expect(await worker.evaluate(() => chrome.storage.local.get("searchMode"))).toEqual({});
  const options = await context.newPage();
  await options.goto(`chrome-extension://${extensionId}/options.html`);
  await expect(options.locator("#searchModeContains")).toBeEnabled();
  await expect(options.locator("#searchModeContains")).toBeChecked();
  await expect(options.locator("#searchModePrefix")).not.toBeChecked();
  const page = await context.newPage();
  await page.goto(`http://127.0.0.1:${port}/allowed/search`);
  await page.locator("#searchBefore").click();
  await page.locator("#searchSelect").focus();
  await openFocusedSelectSearch(page);
  await page.keyboard.type("pan");
  await expect(page.locator("[data-tabby-select-host] .item"))
    .toHaveText(["Japan", "Panama", "Japanese", "New Japan"]);
  expect(await worker.evaluate(() => chrome.storage.local.get("searchMode"))).toEqual({});
  await page.close();
  await options.close();
});

test("supports keyboard selection in all frame types using the top URL", async () => {
  await setSettings({
    searchMode: "prefix",
    urlFilterEnabled: true, urlAllowPatterns: `http://127.0.0.1:${port}/allowed/*`,
    manualEnabledOverride: true
  });
  const page = await context.newPage();
  await page.goto(`http://127.0.0.1:${port}/allowed/frames`);
  await page.evaluate(() => {
    const frame = document.createElement("iframe");
    frame.name = "dynamic";
    frame.src = "/frames/select";
    document.body.appendChild(frame);
  });
  await expect.poll(() => page.frames().some((frame) => frame.name() === "dynamic")).toBe(true);

  for (const name of ["same", "cross", "nested", "blank", "srcdoc", "dynamic"]) {
    const frame = page.frame({ name });
    await expect(frame.locator("#frameSelect")).toBeVisible();
    await frame.evaluate(() => {
      window.frameEvents = { input: 0, change: 0 };
      const select = document.getElementById("frameSelect");
      for (const type of ["input", "change"]) {
        select.addEventListener(type, () => window.frameEvents[type]++);
      }
    });
    await openFrameSuggestion(frame);
    await page.keyboard.type("Tar");
    await expect(frame.locator("[data-tabby-select-host] .item")).toHaveCount(1);
    await expect(frame.locator("[data-tabby-select-host] .pending")).toHaveText("Target");
    const bounds = await frame.locator("[data-tabby-select-host] .root").evaluate((root) => {
      const rect = root.getBoundingClientRect();
      return { top: rect.top, left: rect.left, right: rect.right, bottom: rect.bottom,
        width: window.innerWidth, height: window.innerHeight };
    });
    expect(bounds.top).toBeGreaterThanOrEqual(0);
    expect(bounds.left).toBeGreaterThanOrEqual(0);
    expect(bounds.right).toBeLessThanOrEqual(bounds.width);
    expect(bounds.bottom).toBeLessThanOrEqual(bounds.height);
    await page.keyboard.press("Enter");
    await expect(frame.locator("#frameSelect")).toHaveJSProperty("selectedIndex", 2);
    await expect(frame.locator("#frameAfter")).toBeFocused();
    expect(await frame.evaluate(() => window.frameEvents)).toEqual({ input: 1, change: 1 });
    await frame.locator("#frameSelect").focus();
    await page.keyboard.type("Al");
    await page.keyboard.press("Tab");
    await expect(frame.locator("#frameSelect")).toHaveJSProperty("selectedIndex", 1);
    await expect(frame.locator("#frameAfter")).toBeFocused();
    expect(await frame.evaluate(() => window.frameEvents)).toEqual({ input: 2, change: 2 });
  }

  // With no next element in the frame, native Tab continues into the parent.
  const dynamic = page.frame({ name: "dynamic" });
  await dynamic.locator("#frameAfter").evaluate((element) => element.remove());
  await page.evaluate(() => {
    const after = document.createElement("button");
    after.id = "afterDynamic";
    after.textContent = "After dynamic frame";
    document.body.appendChild(after);
  });
  await dynamic.locator("#frameSelect").focus();
  await page.keyboard.type("Tar");
  await page.keyboard.press("Tab");
  await expect(page.locator("#afterDynamic")).toBeFocused();
  await page.close();
});

test("keeps frames synchronized through SPA navigation, settings, and reload", async () => {
  await setSettings({
    urlFilterEnabled: true, urlAllowPatterns: `http://127.0.0.1:${port}/allowed/*`,
    manualEnabledOverride: true
  });
  const page = await context.newPage();
  await page.goto(`http://127.0.0.1:${port}/allowed/frames`);
  const names = ["same", "cross", "nested", "blank", "srcdoc"];
  for (const name of names) {
    await openFrameSuggestion(page.frame({ name }));
  }
  await page.evaluate(() => history.pushState({}, "", "/blocked/frames"));
  for (const name of names) {
    await expect(page.frame({ name }).locator("[data-tabby-select-host]")).toHaveCount(0);
  }

  // Even a child URL matching the allow list remains disabled under a blocked parent.
  await page.locator('iframe[name="same"]').evaluate((frame) => { frame.src = "/allowed/child"; });
  await expect.poll(() => page.frame({ name: "same" }).url()).toContain("/allowed/child");
  const same = page.frame({ name: "same" });
  await same.locator("#before").click();
  await same.locator("#many").focus();
  await page.keyboard.type("Option");
  // Allow asynchronous initialization to settle before checking a disabled frame.
  await page.waitForTimeout(100);
  await expect(same.locator("[data-tabby-select-host]")).toHaveCount(0);

  await page.evaluate(() => history.pushState({}, "", "/allowed/frames"));
  await page.locator('iframe[name="same"]').evaluate((frame) => { frame.src = "/frames/select"; });
  await expect.poll(() => page.frame({ name: "same" }).url()).toContain("/frames/select");
  for (const name of names) {
    await openFrameSuggestion(page.frame({ name }));
  }
  await setSettings({ manualEnabledOverride: false });
  for (const name of names) {
    await expect(page.frame({ name }).locator("[data-tabby-select-host]")).toHaveCount(0);
  }
  await setSettings({ manualEnabledOverride: true });
  for (const name of names) {
    await openFrameSuggestion(page.frame({ name }));
  }
  await setSettings({ urlFilterEnabled: true, urlAllowPatterns: "https://unrelated.example/*" });
  for (const name of names) {
    await expect(page.frame({ name }).locator("[data-tabby-select-host]")).toHaveCount(0);
  }
  await page.close();
});

test("loads all extension contexts and controls the feature lifecycle", async () => {
  const allowedPattern = `http://127.0.0.1:${port}/allowed/*`;
  await setSettings({
    debugLogEnabled: false,
    urlFilterEnabled: true, urlAllowPatterns: allowedPattern,
    manualEnabledOverride: true
  });
  expect(worker.url()).toBe(`chrome-extension://${extensionId}/background.js`);

  const page = await context.newPage();
  await page.goto(`http://127.0.0.1:${port}/blocked/start`);
  await page.locator("#before").click();
  await page.locator("#many").focus();
  await page.waitForTimeout(100);
  await expect(page.locator("[data-tabby-select-host]")).toHaveCount(0);

  await page.evaluate(() => history.pushState({}, "", "/allowed/start"));
  await page.locator("#before").focus();
  await page.waitForTimeout(100);
  await page.locator("#many").focus();
  await openFocusedSelectSearch(page);

  const initialUi = await page.evaluate(() => {
    const host = document.querySelector("[data-tabby-select-host]");
    const shadow = host.shadowRoot;
    const root = shadow.querySelector(".root");
    const list = shadow.querySelector(".list");
    const rect = root.getBoundingClientRect();
    const selectRect = document.getElementById("many").getBoundingClientRect();
    return {
      hostCount: document.querySelectorAll("[data-tabby-select-host]").length,
      copyright: shadow.querySelector(".copyright").textContent,
      itemCount: list.children.length,
      scrollable: list.scrollHeight > list.clientHeight,
      color: getComputedStyle(root).color,
      fontSize: getComputedStyle(root).fontSize,
      rect: { top: rect.top, left: rect.left, right: rect.right, bottom: rect.bottom },
      selectTop: selectRect.top
    };
  });
  expect(initialUi).toMatchObject({
    hostCount: 1,
    copyright: expectedCopyright,
    itemCount: 60,
    scrollable: true,
    color: "rgb(31, 41, 55)",
    fontSize: "12px"
  });
  expect(initialUi.rect.top).toBeGreaterThanOrEqual(0);
  expect(initialUi.rect.left).toBeGreaterThanOrEqual(0);
  expect(initialUi.rect.right).toBeLessThanOrEqual(800);
  expect(initialUi.rect.bottom).toBeLessThanOrEqual(600);
  expect(initialUi.rect.top).toBeLessThan(initialUi.selectTop);

  await page.locator("#second").focus();
  await openFocusedSelectSearch(page);
  await expect(page.locator("[data-tabby-select-host]")).toHaveCount(1);
  await page.locator("#second").evaluate((select) => {
    select.appendChild(new Option("Second C"));
  });
  await page.waitForFunction(() => {
    const host = document.querySelector("[data-tabby-select-host]");
    return host.shadowRoot.querySelectorAll(".item").length === 3;
  });
  await page.locator("#second").evaluate((select) => select.remove());
  await page.waitForFunction(() => {
    const host = document.querySelector("[data-tabby-select-host]");
    return host && host.shadowRoot.querySelector(".root").hidden;
  });

  await setSettings({ manualEnabledOverride: false });
  await expect(page.locator("[data-tabby-select-host]")).toHaveCount(0);
  await page.locator("#many").evaluate((select) => select.appendChild(new Option("Late")));
  await page.waitForTimeout(100);
  await expect(page.locator("[data-tabby-select-host]")).toHaveCount(0);

  await setSettings({ manualEnabledOverride: true });
  await page.locator("#before").focus();
  await page.waitForTimeout(100);
  await page.locator("#many").focus();
  await openFocusedSelectSearch(page);
  await page.evaluate(() => history.pushState({}, "", "/blocked/end"));
  await expect(page.locator("[data-tabby-select-host]")).toHaveCount(0);
  await page.close();
});

test("runs the installed extension in the support site playground", async () => {
  await setSettings({
    urlFilterEnabled: true, urlAllowPatterns: "",
    manualEnabledOverride: true
  });
  const page = await context.newPage();
  await page.goto(`http://127.0.0.1:${port}/support/manual.html`);

  await page.getByRole("button", { name: "Start practice" }).focus();
  await page.keyboard.press("Tab");
  await openFocusedSelectSearch(page);
  await page.keyboard.type("Jap");
  await page.keyboard.press("Enter");

  await expect(page.locator("#country")).toHaveValue("Japan");
  // The next select opens suggestions as soon as it receives focus.
  await expect(page.locator("[data-tabby-select-host] .root")).toBeVisible();
  await expect(page.locator("[data-tabby-select-host] .query")).toBeFocused();
  await expect(page.locator("[data-tabby-select-host] .item")).toContainText([
    "Choose an option", "Accounting", "Design", "Engineering", "Marketing", "Sales", "Support"
  ]);
  await expect(page.locator("[data-selection-status]")).toContainText(
    "Country or region: Japan"
  );
  await expect(page.locator("[data-event-log]")).toContainText("input");
  await expect(page.locator("[data-event-log]")).toContainText("change");
  await page.close();
});

test("describes the mouse focus setting in both manual languages", async () => {
  const page = await context.newPage();
  await page.goto(`http://127.0.0.1:${port}/support/manual.html`);
  await expect(page.locator('[data-i18n="welcomeInstallText"]')).toContainText("first installation");
  await expect(page.locator('[data-i18n="settingsFileTitle"]')).toHaveText("Settings import / export");
  await expect(page.locator('[data-i18n="settingsFileText"]')).toContainText("tabbyselect-settings.toml");
  await expect(page.locator('[data-i18n="setupTwoText"]')).toContainText("Enable URL filter is off by default");
  await expect(page.locator('[data-i18n="setupPickerTitle"]')).toHaveText("Suggestion display");
  await expect(page.locator('[data-i18n="suggestionContextDescription"]')).toContainText("blue outline");
  await expect(page.locator('[data-i18n="suggestionContextDescription"]')).toContainText("without confirming");
  await expect(page.locator('[data-i18n="enterFocusDescription"]')).toContainText("on by default");
  await expect(page.locator('[data-i18n="enterFocusDescription"]')).toContainText("keeps focus on the same select");
  await expect(page.locator('[data-i18n="setupPickerText"]'))
    .toContainText("on by default");
  await expect(page.locator('[data-i18n="setupPickerText"]'))
    .toContainText("until you interact with the page");
  await page.getByRole("button", { name: "Switch to Japanese" }).click();
  await expect(page.locator('[data-i18n="welcomeInstallText"]')).toContainText("初回インストール後");
  await expect(page.locator('[data-i18n="settingsFileTitle"]')).toHaveText("設定のインポート・エクスポート");
  await expect(page.locator('[data-i18n="settingsFileText"]')).toContainText("含まれる項目だけを上書き");
  await expect(page.locator('[data-i18n="setupTwoText"]')).toContainText("URLフィルターを有効にする");
  await expect(page.locator('[data-i18n="setupTwoText"]')).toContainText("初期設定でオフ");
  await expect(page.locator('[data-i18n="setupPickerTitle"]')).toHaveText("候補UIの表示");
  await expect(page.locator('[data-i18n="suggestionContextDescription"]')).toContainText("青い枠");
  await expect(page.locator('[data-i18n="suggestionContextDescription"]')).toContainText("未確定の候補を確定せずに閉じ");
  await expect(page.locator('[data-i18n="enterFocusDescription"]')).toContainText("初期設定でオン");
  await expect(page.locator('[data-i18n="enterFocusDescription"]')).toContainText("元のselectにフォーカスを残します");
  await expect(page.locator('[data-i18n="setupPickerText"]'))
    .toContainText("初期設定でオン");
  await expect(page.locator('[data-i18n="setupPickerText"]'))
    .toContainText("ページ遷移後、操作するまでは");
  await page.getByRole("button", { name: "英語に切り替える" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await page.close();
});

test("publishes the privacy policy in Japanese and English", async () => {
  const page = await context.newPage();
  await page.goto(`http://127.0.0.1:${port}/support/privacy.html`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Privacy Policy");
  await expect(page.getByRole("heading", { name: "Information processed" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Collection, transmission, and sharing" })).toBeVisible();
  await page.getByRole("button", { name: "Switch to Japanese" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("プライバシーポリシー");
  await expect(page.locator('a[href="mailto:apricot.personal.labo@gmail.com"]')).toBeVisible();
  await page.close();
});

test("preserves keyboard selection and light-DOM focus behavior", async () => {
  await setSettings({
    urlFilterEnabled: true, urlAllowPatterns: `http://127.0.0.1:${port}/allowed/*`,
    manualEnabledOverride: true
  });
  const page = await context.newPage();
  await page.goto(`http://127.0.0.1:${port}/allowed/keyboard`);
  await page.locator("#before").click();
  await page.locator("#many").focus();
  await openFocusedSelectSearch(page);

  await page.keyboard.type("zzz");
  expect(
    await page.evaluate(
      () =>
        document
          .querySelector("[data-tabby-select-host]")
          .shadowRoot.querySelector(".item.empty").textContent
    )
  ).toBe("No matching options");
  await page.keyboard.press("Escape");

  const selectedBefore = await page.locator("#many").evaluate((select) => select.selectedIndex);
  await page.keyboard.type("Option 5");
  await page.keyboard.press("ArrowDown");
  const pending = await page.evaluate(() => {
    const shadow = document.querySelector("[data-tabby-select-host]").shadowRoot;
    const list = shadow.querySelector(".list");
    const item = shadow.querySelector(".pending");
    const listRect = list.getBoundingClientRect();
    const itemRect = item.getBoundingClientRect();
    return {
      selectedIndex: document.getElementById("many").selectedIndex,
      visible: itemRect.top >= listRect.top && itemRect.bottom <= listRect.bottom
    };
  });
  expect(pending).toEqual({ selectedIndex: selectedBefore, visible: true });

  await page.keyboard.press("Enter");
  await expect(page.locator("[data-tabby-select-host] .root")).toBeVisible();
  await expect(page.locator("[data-tabby-select-host] .query")).toBeFocused();
  await expect(page.locator("[data-tabby-select-host] .item")).toHaveText(["Second A", "Second B"]);
  expect(await page.evaluate(() => window.eventCounts)).toEqual({ input: 1, change: 1 });

  await page.locator("#many").focus();
  await page.keyboard.type("Option 2");
  await page.keyboard.press("Backspace");
  expect(
    await page.evaluate(
      () =>
        document
          .querySelector("[data-tabby-select-host]")
          .shadowRoot.querySelector(".query").value
    )
  ).toBe("Option ");
  await page.keyboard.press("Escape");
  expect(
    await page.evaluate(
      () =>
        document
          .querySelector("[data-tabby-select-host]")
          .shadowRoot.querySelectorAll(".item").length
    )
  ).toBe(60);
  await page.keyboard.press("Escape");
  await page.waitForFunction(() =>
    document
      .querySelector("[data-tabby-select-host]")
      .shadowRoot.querySelector(".root").hidden
  );

  await page.locator("#many").focus();
  await page.keyboard.type("Option 1");
  await page.keyboard.press("Tab");
  await expect(page.locator("[data-tabby-select-host] .root")).toBeVisible();
  await expect(page.locator("[data-tabby-select-host] .query")).toBeFocused();
  await expect(page.locator("[data-tabby-select-host] .item")).toHaveText(["Second A", "Second B"]);
  expect(await page.evaluate(() => window.eventCounts)).toEqual({ input: 2, change: 2 });

  await page.locator("#positiveSelect").focus();
  await page.keyboard.type("Target");
  await page.keyboard.press("Enter");
  await expect(page.locator("#positiveTarget")).toBeFocused();

  await page.locator("#skipSelect").focus();
  await page.keyboard.type("Target");
  await page.keyboard.press("Enter");
  await expect(page.locator("#skipTarget")).toBeFocused();

  await page.locator("#radioSelect").focus();
  await page.keyboard.type("Target");
  await page.keyboard.press("Enter");
  await expect(page.locator("#radioChecked")).toBeFocused();
  await page.close();
});

for (const moveFocusAfterEnter of [true, false]) {
  test(`handles empty and disabled options without bypassing native constraints (move focus: ${moveFocusAfterEnter})`, async () => {
    await setSettings({ moveFocusAfterEnter });
    await setSettings({
      urlFilterEnabled: true, urlAllowPatterns: `http://127.0.0.1:${port}/allowed/*`,
      manualEnabledOverride: true
    });
    const page = await context.newPage();
    await page.goto(`http://127.0.0.1:${port}/allowed/options`);
    await page.locator("#before").click();
    await page.locator("#optionStates").focus();
    await openFocusedSelectSearch(page);

    expect(
      await page.evaluate(() => {
        const items = document
          .querySelector("[data-tabby-select-host]")
          .shadowRoot.querySelectorAll(".item");
        return Array.from(items, (item) => item.textContent);
      })
    ).toEqual(["(Empty)", "Enabled option"]);

    await page.keyboard.type("Disabled");
    expect(
      await page.evaluate(
        () =>
          document
            .querySelector("[data-tabby-select-host]")
            .shadowRoot.querySelector(".item.empty").textContent
      )
    ).toBe("No matching options");
    await page.keyboard.press("Escape");

    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await expect(page.locator(moveFocusAfterEnter ? "#optionStatesAfter" : "#optionStates")).toBeFocused();
    expect(await page.locator("#optionStates").evaluate((select) => select.selectedIndex)).toBe(0);
    expect(await page.evaluate(() => window.optionStateEvents)).toEqual({ input: 1, change: 1 });

    await page.locator("#optionStates").focus();
    await page.keyboard.type("Enabled");
    await page.locator("[data-tabby-select-host] .query").evaluate((input) => {
      const select = document.getElementById("optionStates");
      select.options[3].disabled = true;
      input.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Enter", bubbles: true, composed: true, cancelable: true })
      );
    });
    await expect(page.locator("[data-tabby-select-host] .query")).toBeFocused();
    expect(await page.locator("#optionStates").evaluate((select) => select.selectedIndex)).toBe(0);
    expect(await page.evaluate(() => window.optionStateEvents)).toEqual({ input: 1, change: 1 });
    await page.close();
  });
}

test("renders the popup and URL settings", async () => {
  await setSettings({ moveFocusAfterEnter: true });
  const popup = await context.newPage();
  await popup.goto(`chrome-extension://${extensionId}/popup.html`);
  await expect(popup.locator("#iconToggleEnabled")).toBeDisabled();
  expect(await popup.evaluate(() => navigator.language)).toBe("fr-FR");
  await expect(popup.locator("html")).toHaveAttribute("lang", "en");
  await expect(popup.locator("#openOptions")).toHaveText("Open settings");
  expect(
    await popup.evaluate(() => {
      const body = getComputedStyle(document.body);
      const switchControl = getComputedStyle(document.querySelector(".switch"));
      const button = document.querySelector("#openOptions").getBoundingClientRect();

      return {
        bodyWidth: body.width,
        bodyMargin: body.margin,
        bodyColor: body.color,
        switchWidth: switchControl.width,
        switchHeight: switchControl.height,
        buttonWidth: button.width
      };
    })
  ).toEqual({
    bodyWidth: "200px",
    bodyMargin: "10px",
    bodyColor: "rgb(31, 41, 51)",
    switchWidth: "38px",
    switchHeight: "22px",
    buttonWidth: 200
  });

  const options = await context.newPage();
  await options.goto(`chrome-extension://${extensionId}/options.html`);
  await expect(options.locator("#settings-title")).toHaveText("Settings");
  await expect(options.locator("#urlAllowPatterns")).toHaveValue(
    `http://127.0.0.1:${port}/allowed/*`
  );
  await popup.close();
  await options.close();
});

test("saves and reloads the search mode without overwriting other settings", async () => {
  const allowedPattern = `http://127.0.0.1:${port}/allowed/*`;
  await setSettings({ urlFilterEnabled: true, urlAllowPatterns: allowedPattern, manualEnabledOverride: true });
  await worker.evaluate(() => chrome.storage.local.remove("searchMode"));
  const options = await context.newPage();
  await options.goto(`chrome-extension://${extensionId}/options.html`);
  await expect(options.locator("#searchModeContains")).toBeEnabled();
  await expect(options.locator("#searchModeContains")).toBeChecked();
  await expect(options.locator("#searchModePrefix")).not.toBeChecked();
  await expect(options.locator("#search-settings-title")).toHaveText("Search mode");
  // Change another control without submitting it; mode saving must not copy that value.
  await options.locator("#urlAllowPatterns").evaluate((input) => { input.value = "unsaved"; });
  await options.locator("#searchModePrefix").check();
  await expect(options.locator("#status")).toHaveText("Settings saved.");
  expect(await worker.evaluate(() => chrome.storage.local.get(["searchMode", "urlAllowPatterns"])))
    .toEqual({ searchMode: "prefix", urlAllowPatterns: allowedPattern });
  await options.reload();
  await expect(options.locator("#searchModePrefix")).toBeEnabled();
  await expect(options.locator("#searchModePrefix")).toBeChecked();
  await options.locator("#searchModeContains").evaluate((input) => { input.checked = true; });
  await options.locator("#urlAllowPatterns").fill(`${allowedPattern}\nhttps://example.com/*`);
  await options.locator("#search-settings-title").click();
  await expect.poll(() => worker.evaluate(() => chrome.storage.local.get("urlAllowPatterns")))
    .toEqual({ urlAllowPatterns: `${allowedPattern}\nhttps://example.com/*` });
  expect(await worker.evaluate(() => chrome.storage.local.get("searchMode")))
    .toEqual({ searchMode: "prefix" });
  await options.reload();
  await expect(options.locator("#searchModePrefix")).toBeChecked();
  await options.screenshot({ path: path.join(os.tmpdir(), "tabbyselect-search-options.png"), fullPage: true });
  await options.close();
});

test("updates an active search without committing and preserves keyboard selection", async () => {
  await setSettings({ searchMode: "prefix", urlFilterEnabled: true, urlAllowPatterns: "", manualEnabledOverride: true });
  const page = await context.newPage();
  await page.goto(`http://127.0.0.1:${port}/allowed/search`);
  const select = page.locator("#searchSelect");
  const items = page.locator("[data-tabby-select-host] .item");
  const query = page.locator("[data-tabby-select-host] .query");
  const pending = page.locator("[data-tabby-select-host] .pending");
  await page.locator("#searchBefore").click();
  await select.focus();
  await openFocusedSelectSearch(page);
  await expect(items).toHaveCount(6);
  await page.keyboard.type("pan");
  await expect(items).toHaveText(["Panama"]);
  await expect(pending).toHaveText("Panama");

  await setSettings({ searchMode: "contains" });
  await expect(query).toHaveValue("pan");
  await expect(items).toHaveText(["Japan", "Panama", "Japanese", "New Japan"]);
  await expect(pending).toHaveText("Japan");
  await expect(select).toHaveJSProperty("selectedIndex", 0);
  expect(await page.evaluate(() => window.searchEvents)).toEqual({ input: 0, change: 0 });
  await setSettings({ searchMode: "prefix" });
  await expect(items).toHaveText(["Panama"]);
  await expect(pending).toHaveText("Panama");
  expect(await page.evaluate(() => window.searchEvents)).toEqual({ input: 0, change: 0 });
  await setSettings({ searchMode: "contains" });
  await expect(pending).toHaveText("Japan");
  await page.keyboard.press("Enter");
  await expect(select).toHaveJSProperty("selectedIndex", 1);
  await expect(page.locator("#searchAfter")).toBeFocused();
  expect(await page.evaluate(() => window.searchEvents)).toEqual({ input: 1, change: 1 });

  await select.focus();
  await page.keyboard.type("pan");
  await expect(pending).toHaveText("Panama");
  await page.keyboard.press("ArrowDown");
  await expect(pending).toHaveText("Japanese");
  await page.keyboard.press("Tab");
  await expect(select).toHaveJSProperty("selectedIndex", 3);
  await expect(page.locator("#searchAfter")).toBeFocused();
  expect(await page.evaluate(() => window.searchEvents)).toEqual({ input: 2, change: 2 });

  await select.focus();
  await page.keyboard.type("pan");
  await expect(pending).toHaveText("New Japan");
  await page.keyboard.press("ArrowDown");
  await expect(pending).toHaveText("Japan");
  await page.keyboard.press("ArrowUp");
  await expect(pending).toHaveText("New Japan");
  await page.keyboard.press("Escape");
  await expect(items).toHaveCount(6);
  await page.keyboard.type(" Japan ");
  await expect(items).toHaveText(["Japan", "Japanese", "New Japan"]);
  await page.keyboard.press("Escape");
  await page.keyboard.type("zzz");
  await expect(items).toHaveText(["No matching options"]);
  await page.keyboard.press("Enter");
  await expect(select).toHaveJSProperty("selectedIndex", 3);
  expect(await page.evaluate(() => window.searchEvents)).toEqual({ input: 2, change: 2 });
  await page.close();
});

test("applies search mode changes to all frame types", async () => {
  await setSettings({ searchMode: "prefix", urlFilterEnabled: true, urlAllowPatterns: "", manualEnabledOverride: true });
  const page = await context.newPage();
  await page.goto(`http://127.0.0.1:${port}/allowed/frames`);
  for (const name of ["same", "cross", "nested", "blank", "srcdoc"]) {
    const frame = page.frame({ name });
    await setSettings({ searchMode: "prefix" });
    await frame.locator("#frameSelect").evaluate((select) => {
      select.innerHTML = '<option>Initial</option><option>Japan</option>';
      window.searchEvents = { input: 0, change: 0 };
      for (const type of ["input", "change"]) {
        select.addEventListener(type, () => window.searchEvents[type]++);
      }
    });
    await openFrameSuggestion(frame);
    await page.keyboard.type("pan");
    await expect(frame.locator("[data-tabby-select-host] .item")).toHaveText(["No matching options"]);
    await setSettings({ searchMode: "contains" });
    await expect(frame.locator("[data-tabby-select-host] .query")).toHaveValue("pan");
    await expect(frame.locator("[data-tabby-select-host] .pending")).toHaveText("Japan");
    await expect(frame.locator("#frameSelect")).toHaveJSProperty("selectedIndex", 0);
    expect(await frame.evaluate(() => window.searchEvents)).toEqual({ input: 0, change: 0 });
    await setSettings({ searchMode: "prefix" });
    await expect(frame.locator("[data-tabby-select-host] .item")).toHaveText(["No matching options"]);
    await expect(frame.locator("[data-tabby-select-host] .pending")).toHaveCount(0);
    await setSettings({ searchMode: "contains" });
    await expect(frame.locator("[data-tabby-select-host] .pending")).toHaveText("Japan");
    await page.keyboard.press("Enter");
    await expect(frame.locator("#frameSelect")).toHaveJSProperty("selectedIndex", 1);
    await expect(frame.locator("#frameAfter")).toBeFocused();
    expect(await frame.evaluate(() => window.searchEvents)).toEqual({ input: 1, change: 1 });
  }
  await page.evaluate(() => {
    const frame = document.createElement("iframe");
    frame.name = "dynamicSearch";
    frame.src = "/frames/select";
    document.body.appendChild(frame);
  });
  await expect.poll(() => page.frames().some((frame) => frame.name() === "dynamicSearch")).toBe(true);
  const dynamic = page.frame({ name: "dynamicSearch" });
  await openFrameSuggestion(dynamic);
  await page.keyboard.type("get");
  await expect(dynamic.locator("[data-tabby-select-host] .pending")).toHaveText("Target");
  await page.keyboard.press("Tab");
  await expect(dynamic.locator("#frameSelect")).toHaveJSProperty("selectedIndex", 2);
  await page.close();
});

for (const moveFocusAfterEnter of [true, false]) {
  test(`handles native IME composition without committing the select (move focus: ${moveFocusAfterEnter})`, async () => {
    await setSettings({ moveFocusAfterEnter });
    const page = await context.newPage();
    await openUnicodeSearch(page);
    const input = page.getByRole("combobox", { name: "Search options" });
    const items = page.locator("[data-tabby-select-host] .item");
    const cdp = await context.newCDPSession(page);
    await expect(input).toHaveAttribute("tabindex", "-1");
    await expect(items).toHaveCount(10);
    await cdp.send("Input.imeSetComposition", { text: "にほん", selectionStart: 3, selectionEnd: 3 });
    await expect(input).toHaveValue("にほん");
    await expect(items).toHaveCount(10);
    for (const key of ["Enter", "ArrowDown", "Escape", "Tab"]) {
      expect(await input.evaluate((element, key) => element.dispatchEvent(
        new KeyboardEvent("keydown", { key, bubbles: true, composed: true, cancelable: true, isComposing: true })
      ), key)).toBe(true);
    }
    await cdp.send("Input.imeSetComposition", { text: "日本", selectionStart: 2, selectionEnd: 2 });
    await setSettings({ searchMode: "contains" });
    await page.locator("#unicodeSelect").evaluate((select) => select.appendChild(new Option("日本国")));
    await expect(items).toHaveCount(11);
    await expect(input).toHaveValue("日本");
    await cdp.send("Input.insertText", { text: "日本" });
    await expect(input).toHaveValue("日本");
    await expect(items).toHaveText(["日本", "日本語", "東京日本", "😀日本", "日本国"]);
    await expect(page.locator("#unicodeSelect")).toHaveJSProperty("selectedIndex", 0);
    expect(await page.evaluate(() => window.unicodeEvents)).toEqual({ input: 0, change: 0 });
    await page.keyboard.press("Enter");
    await expect(page.locator("#unicodeSelect")).toHaveJSProperty("selectedIndex", 1);
    await expect(page.locator(moveFocusAfterEnter ? "#unicodeAfter" : "#unicodeSelect")).toBeFocused();
    expect(await page.evaluate(() => window.unicodeEvents)).toEqual({ input: 1, change: 1 });
    await cdp.detach();
    await page.close();
  });
}

test("supports full-width text, paste, replacement, and native deletion in both modes", async () => {
  await setSettings({ moveFocusAfterEnter: true });
  const page = await context.newPage();
  for (const mode of ["prefix", "contains"]) {
    await openUnicodeSearch(page, mode);
    const input = page.locator("[data-tabby-select-host] .query");
    const items = page.locator("[data-tabby-select-host] .item");
    await page.keyboard.insertText("ＡＢ");
    await expect(items).toHaveText(["ＡＢＣ"]);
    await page.keyboard.press("Control+a");
    await page.keyboard.insertText("AB");
    await expect(items).toHaveText(["ABC"]);
    await page.keyboard.press("Control+a");
    await page.keyboard.insertText("にほん");
    await expect(items).toHaveText(["にほん"]);
    await page.keyboard.press("Control+a");
    await page.keyboard.insertText("ニホン");
    await expect(items).toHaveText(["ニホン"]);
    await input.evaluate((element) => element.setSelectionRange(0, element.value.length));
    await page.keyboard.insertText("１２３");
    await expect(input).toHaveValue("１２３");
    await expect(items).toHaveText(["１２３"]);
    await page.keyboard.press("Control+a");
    await page.keyboard.insertText("😀日");
    await page.keyboard.press("Backspace");
    await expect(input).toHaveValue("😀");
    await page.keyboard.press("Backspace");
    await expect(input).toHaveValue("");
    await expect(items).toHaveCount(10);
    await context.grantPermissions(["clipboard-read", "clipboard-write"], {
      origin: `http://127.0.0.1:${port}`
    });
    await page.evaluate(() => navigator.clipboard.writeText("日本語"));
    await page.keyboard.press("Control+v");
    await expect(input).toHaveValue("日本語");
    await expect(items).toHaveText(["日本語"]);
    expect(await page.evaluate(() => window.unicodeEvents)).toEqual({ input: 0, change: 0 });
    await page.keyboard.press("Tab");
    await expect(page.locator("#unicodeSelect")).toHaveJSProperty("selectedIndex", 2);
    await expect(page.locator("#unicodeAfter")).toBeFocused();
    expect(await page.evaluate(() => window.unicodeEvents)).toEqual({ input: 1, change: 1 });
  }
  await page.close();
});

test("handles composition cancellation and alternate event ordering", async () => {
  const page = await context.newPage();
  await openUnicodeSearch(page);
  const input = page.locator("[data-tabby-select-host] .query");
  const items = page.locator("[data-tabby-select-host] .item");
  const cdp = await context.newCDPSession(page);
  await cdp.send("Input.imeSetComposition", { text: "にほん", selectionStart: 3, selectionEnd: 3 });
  await cdp.send("Input.imeSetComposition", { text: "", selectionStart: 0, selectionEnd: 0 });
  await expect(input).toHaveValue("");
  await expect(items).toHaveCount(10);
  await input.evaluate((element) => {
    element.dispatchEvent(new CompositionEvent("compositionstart", { bubbles: true, data: "" }));
    element.value = "日本";
    element.dispatchEvent(new InputEvent("input", { bubbles: true, isComposing: true, data: "日本" }));
    element.dispatchEvent(new CompositionEvent("compositionend", { bubbles: true, data: "日本" }));
    element.dispatchEvent(new InputEvent("input", { bubbles: true, data: "日本" }));
  });
  await expect(input).toHaveValue("日本");
  await expect(items).toHaveText(["日本", "日本語"]);
  expect(await input.evaluate((element) => element.dispatchEvent(new KeyboardEvent("keydown", {
    key: "Enter", keyCode: 229, bubbles: true, composed: true, cancelable: true
  })))).toBe(true);
  await expect(page.locator("#unicodeSelect")).toHaveJSProperty("selectedIndex", 0);
  expect(await page.evaluate(() => window.unicodeEvents)).toEqual({ input: 0, change: 0 });
  await page.keyboard.press("Shift+Tab");
  await expect(page.locator("#unicodeBefore")).toBeFocused();
  await expect(page.locator("#unicodeSelect")).toHaveJSProperty("selectedIndex", 1);
  await cdp.detach();
  await page.close();
});

test("preserves mouse interaction and cleans up focused composition sessions", async () => {
  const page = await context.newPage();
  await openUnicodeSearch(page);
  let input = page.locator("[data-tabby-select-host] .query");
  await input.click();
  await page.keyboard.insertText("日本");
  await expect(input).toHaveValue("日本");
  await page.locator("#unicodeSelect").evaluate((select) => {
    select.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
    select.focus();
  });
  await expect(page.locator("#unicodeSelect")).toBeFocused();
  await expect(page.locator("[data-tabby-select-host] .root")).toBeHidden();
  await page.locator("#unicodeBefore").focus();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Home");
  await expect(input).toBeFocused();
  await page.locator("#unicodeAfter").click();
  await expect(page.locator("[data-tabby-select-host] .root")).toBeHidden();
  await page.locator("#unicodeSelect").evaluate((select) => {
    select.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
    select.focus();
  });
  await expect(page.locator("#unicodeSelect")).toBeFocused();
  await expect(page.locator("[data-tabby-select-host] .root")).toBeHidden();
  await page.locator("#unicodeBefore").focus();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Home");
  await expect(input).toBeFocused();
  const cdp = await context.newCDPSession(page);
  await cdp.send("Input.imeSetComposition", { text: "にほん", selectionStart: 3, selectionEnd: 3 });
  await setSettings({ manualEnabledOverride: false });
  await expect(page.locator("[data-tabby-select-host]")).toHaveCount(0);
  await expect(page.locator("#unicodeSelect")).toBeFocused();
  expect(await page.evaluate(() => window.unicodeEvents)).toEqual({ input: 0, change: 0 });
  await setSettings({ manualEnabledOverride: true });
  await page.locator("#unicodeBefore").focus();
  await page.keyboard.press("Tab");
  input = page.locator("[data-tabby-select-host] .query");
  await page.keyboard.press("Home");
  await expect(input).toHaveValue("");
  await cdp.send("Input.imeSetComposition", { text: "にほん", selectionStart: 3, selectionEnd: 3 });
  await page.locator("#unicodeSelect").evaluate((select) => select.remove());
  await expect(page.locator("[data-tabby-select-host] .root")).toBeHidden();
  expect(await page.evaluate(() => window.unicodeEvents)).toEqual({ input: 0, change: 0 });
  await cdp.detach();
  await page.close();
});

test("supports Japanese IME composition inside all supported frame types", async () => {
  await setSettings({ searchMode: "prefix", urlFilterEnabled: true, urlAllowPatterns: "", manualEnabledOverride: true });
  const page = await context.newPage();
  await page.goto(`http://127.0.0.1:${port}/allowed/frames`);
  const cdp = await context.newCDPSession(page);
  for (const name of ["same", "cross", "nested", "blank", "srcdoc"]) {
    const frame = page.frame({ name });
    await frame.locator("#frameSelect").evaluate((select) => {
      select.innerHTML = '<option>Initial</option><option>日本</option><option>日本語</option>';
    });
    await openFrameSuggestion(frame);
    const input = frame.locator("[data-tabby-select-host] .query");
    await expect(input).toBeFocused();
    await cdp.send("Input.imeSetComposition", { text: "にほん", selectionStart: 3, selectionEnd: 3 });
    await expect(input).toHaveValue("にほん");
    await expect(frame.locator("[data-tabby-select-host] .item")).toHaveCount(3);
    await cdp.send("Input.insertText", { text: "日本" });
    await expect(input).toHaveValue("日本");
    await expect(frame.locator("[data-tabby-select-host] .item")).toHaveText(["日本", "日本語"]);
    await expect(frame.locator("#frameSelect")).toHaveJSProperty("selectedIndex", 0);
    await page.keyboard.press("Enter");
    await expect(frame.locator("#frameSelect")).toHaveJSProperty("selectedIndex", 1);
    await expect(frame.locator("#frameAfter")).toBeFocused();
  }
  await cdp.detach();
  await page.close();
});

const selectSizeAttributes = [null, "", "0", "1", "2", "5", "100", "-1", "invalid", "4294967295"];

test("searches and confirms single selects independently of their size", async () => {
  await setSettings({ switchFromPickerOnKeydown: false, searchMode: "prefix", urlFilterEnabled: true, urlAllowPatterns: "", manualEnabledOverride: true });
  const page = await context.newPage();
  await page.goto(`http://127.0.0.1:${port}/allowed/search`);
  const select = page.locator("#searchSelect");
  const input = page.locator("[data-tabby-select-host] .query");
  for (const size of selectSizeAttributes) {
    await select.evaluate((element, size) => {
      if (size === null) element.removeAttribute("size");
      else element.setAttribute("size", size);
      element.selectedIndex = 0;
      window.searchEvents = { input: 0, change: 0 };
    }, size);
    await page.locator("#searchBefore").focus();
    await page.keyboard.press("Tab");
    await expect(input).toBeFocused();
    await expect(page.locator("[data-tabby-select-host] .root")).toBeVisible();
    await page.keyboard.press("p");
    await expect(input).toBeFocused();
    await expect(input).toHaveValue("p");
    await input.fill("pan");
    await expect(page.locator("[data-tabby-select-host] .pending")).toHaveText("Panama");
    await expect(select).toHaveJSProperty("selectedIndex", 0);
    expect(await page.evaluate(() => window.searchEvents)).toEqual({ input: 0, change: 0 });
    await page.keyboard.press("Tab");
    await expect(select).toHaveJSProperty("selectedIndex", 2);
    await expect(page.locator("#searchAfter")).toBeFocused();
    expect(await select.getAttribute("size")).toBe(size);
    expect(await page.evaluate(() => window.searchEvents)).toEqual({ input: 1, change: 1 });
  }
  await page.close();
});

test("persists the Enter focus preference and preserves it when importing older files", async () => {
  await worker.evaluate(() => chrome.storage.local.remove("moveFocusAfterEnter"));
  const options = await context.newPage();
  await options.goto(`chrome-extension://${extensionId}/options.html`);
  const toggle = options.locator("#moveFocusAfterEnter");
  await expect(toggle).toBeEnabled();
  await expect(toggle).toBeChecked();
  await toggle.uncheck();
  await expect(options.locator("#status")).toHaveText("Settings saved.");
  await options.reload();
  await expect(toggle).not.toBeChecked();
  await options.locator("#importFile").setInputFiles({ name: "old.toml", mimeType: "application/toml",
    buffer: Buffer.from('search_mode = "prefix"\n') });
  await expect(options.locator("#status")).toHaveText("Settings imported and saved.");
  await expect(toggle).not.toBeChecked();
  await toggle.check();
  await expect.poll(() => worker.evaluate(() => chrome.storage.local.get("moveFocusAfterEnter")))
    .toEqual({ moveFocusAfterEnter: true });
  await options.reload();
  await expect(toggle).toBeChecked();
  await options.screenshot({ path: path.join(os.tmpdir(), "tabbyselect-enter-focus-options.png"), fullPage: true });
  await options.close();
});

test("applies Enter focus changes to an open search while retaining other controls", async () => {
  await setSettings({ moveFocusAfterEnter: true, searchMode: "prefix",
    showSuggestionsOnMouseFocus: true, manualEnabledOverride: true, urlFilterEnabled: false });
  const page = await context.newPage();
  await page.goto(`http://127.0.0.1:${port}/allowed/search`);
  const select = page.locator("#searchSelect");
  const query = page.locator("[data-tabby-select-host] .query");
  const root = page.locator("[data-tabby-select-host] .root");
  await page.locator("#searchBefore").click();
  await select.focus();
  await page.keyboard.type("Japan");
  await setSettings({ moveFocusAfterEnter: false });
  await page.keyboard.press("Enter");
  await expect(select).toHaveJSProperty("selectedIndex", 1);
  await expect(select).toBeFocused();
  await expect(root).toBeHidden();
  expect(await page.evaluate(() => window.searchEvents)).toEqual({ input: 1, change: 1 });

  // Confirming the already selected value still closes the UI and stays here.
  await page.keyboard.type("Japan");
  await page.keyboard.press("ArrowDown");
  await expect(page.locator("[data-tabby-select-host] .pending")).toHaveText("Japan");
  await page.keyboard.press("Enter");
  await expect(select).toBeFocused();
  await expect(root).toBeHidden();
  expect(await page.evaluate(() => window.searchEvents)).toEqual({ input: 2, change: 2 });

  await page.keyboard.type("zzz");
  await page.keyboard.press("Enter");
  await expect(query).toBeFocused();
  expect(await page.evaluate(() => window.searchEvents)).toEqual({ input: 2, change: 2 });
  await page.keyboard.type("Panama");
  await page.keyboard.press("Tab");
  await expect(page.locator("#searchAfter")).toBeFocused();
  await expect(select).toHaveJSProperty("selectedIndex", 2);

  await select.focus();
  await page.keyboard.type("Japan");
  await page.keyboard.press("Shift+Tab");
  await expect(page.locator("#searchBefore")).toBeFocused();
  await expect(select).toHaveJSProperty("selectedIndex", 3);

  await select.focus();
  await page.keyboard.type("Panama");
  await page.locator("[data-tabby-select-host] .item", { hasText: "Panama" }).click();
  await expect(select).toBeFocused();
  await expect(root).toBeHidden();
  await expect(select).toHaveJSProperty("selectedIndex", 2);

  await page.keyboard.type("Panama");
  await setSettings({ moveFocusAfterEnter: true });
  await page.keyboard.press("Enter");
  await expect(page.locator("#searchAfter")).toBeFocused();
  await page.close();
});

test("applies Enter focus preference changes across frame types", async () => {
  await setSettings({ moveFocusAfterEnter: true, searchMode: "prefix",
    showSuggestionsOnMouseFocus: true, manualEnabledOverride: true, urlFilterEnabled: false });
  const page = await context.newPage();
  await page.goto(`http://127.0.0.1:${port}/allowed/frames`);
  for (const name of ["same", "cross", "nested", "blank", "srcdoc"]) {
    const frame = page.frame({ name });
    await openFrameSuggestion(frame);
    await page.keyboard.type("Target");
    await setSettings({ moveFocusAfterEnter: false });
    await page.keyboard.press("Enter");
    await expect(frame.locator("#frameSelect")).toBeFocused();
    await expect(frame.locator("#frameSelect")).toHaveJSProperty("selectedIndex", 2);
    await expect(frame.locator("[data-tabby-select-host] .root")).toBeHidden();
    await page.keyboard.type("Target");
    await setSettings({ moveFocusAfterEnter: true });
    await page.keyboard.press("Enter");
    await expect(frame.locator("#frameAfter")).toBeFocused();
  }
  await page.close();
});

test("identifies the target using ARIA names, labels, and a safe fallback", async () => {
  await setSettings({ manualEnabledOverride: true, urlFilterEnabled: false, moveFocusAfterEnter: true });
  const page = await context.newPage();
  await page.goto(`http://127.0.0.1:${port}/allowed/search`);
  await page.evaluate(() => {
    const select = document.getElementById("searchSelect");
    const wrapper = document.createElement("label");
    wrapper.append(" Wrapped label ");
    select.before(wrapper);
    wrapper.append(select);
    const external = document.createElement("label");
    external.htmlFor = select.id;
    external.textContent = " External label ";
    document.body.append(external);
    for (const [id, text] of [["nameOne", " Country \n"], ["nameTwo", " or region "]]) {
      const span = document.createElement("span");
      span.id = id;
      span.textContent = text;
      document.body.append(span);
    }
  });
  const select = page.locator("#searchSelect");
  const title = page.locator("[data-tabby-select-host] .target-title");
  const query = page.getByRole("combobox", { name: "Search options" });
  const show = async () => {
    await page.locator("#searchBefore").click();
    await select.focus();
    await expect(query).toBeFocused();
  };
  await show();
  await expect(title).toHaveText("Suggestions for Wrapped label External label");
  await select.evaluate((element) => element.setAttribute("aria-label", " ARIA name "));
  await show();
  await expect(title).toHaveText("Suggestions for ARIA name");
  await select.evaluate((element) => element.setAttribute("aria-labelledby", "missing nameOne nameTwo"));
  await show();
  await expect(title).toHaveText("Suggestions for Country or region");
  await expect(query).toHaveAccessibleDescription("Suggestions for Country or region");
  await expect(query).toHaveAttribute("aria-controls", "tabby-select-options");
  await select.evaluate((element) => element.setAttribute("aria-labelledby", "missing"));
  await show();
  await expect(title).toHaveText("Suggestions for ARIA name");
  const longName = '<img src=x onerror="alert(1)"> ' + "Very long field name ".repeat(20);
  await select.evaluate((element, name) => element.setAttribute("aria-label", name), longName);
  await show();
  await expect(title).toHaveText(`Suggestions for ${longName.trim()}`);
  await expect(title).toHaveAttribute("title", `Suggestions for ${longName.trim()}`);
  expect(await title.evaluate((element) => ({
    children: element.children.length,
    clamp: getComputedStyle(element).webkitLineClamp
  }))).toMatchObject({ children: 0, clamp: "2" });
  expect(await title.evaluate((element) => element.clientHeight <= parseFloat(getComputedStyle(element).lineHeight) * 2 + 1)).toBe(true);
  await select.evaluate((element) => {
    element.removeAttribute("aria-label");
    for (const label of element.labels) {
      for (const node of Array.from(label.childNodes)) {
        if (node !== element) node.remove();
      }
    }
  });
  await show();
  await expect(title).toHaveText("Search options");
  await page.close();
});

test("tracks target highlighting without altering the page and cleans up on every exit", async () => {
  await setSettings({ manualEnabledOverride: true, urlFilterEnabled: false });
  const page = await context.newPage();
  await page.goto(`http://127.0.0.1:${port}/allowed/search`);
  await page.evaluate(() => {
    document.body.style.minHeight = "1600px";
    const scroller = document.createElement("div");
    scroller.id = "targetScroller";
    scroller.style.cssText = "height:250px;overflow:auto;margin-top:80px";
    const content = document.createElement("div");
    content.style.cssText = "height:800px;padding-top:90px";
    document.body.append(scroller);
    scroller.append(content);
    const select = document.getElementById("searchSelect");
    select.setAttribute("aria-label", "Country");
    content.append(select);
    const other = select.cloneNode(true);
    other.id = "otherSelect";
    other.setAttribute("aria-label", "Priority");
    content.append(other);
    window.originalSelectStyle = select.getAttribute("style");
  });
  const select = page.locator("#searchSelect");
  const highlight = page.locator("[data-tabby-select-host] .target-highlight");
  const title = page.locator("[data-tabby-select-host] .target-title");
  const aligned = async (id) => expect.poll(() => page.evaluate((id) => {
    const rect = document.getElementById(id).getBoundingClientRect();
    const mark = document.querySelector("[data-tabby-select-host]").shadowRoot.querySelector(".target-highlight");
    const box = mark.getBoundingClientRect();
    return !mark.hidden && Math.abs(box.left - rect.left + 3) < 1 &&
      Math.abs(box.top - rect.top + 3) < 1 && Math.abs(box.width - rect.width - 6) < 1 &&
      Math.abs(box.height - rect.height - 6) < 1;
  }, id)).toBe(true);
  await page.locator("#searchBefore").click();
  await select.focus();
  await aligned("searchSelect");
  await expect(title).toHaveText("Suggestions for Country");
  expect(await highlight.evaluate((element) => getComputedStyle(element).pointerEvents)).toBe("none");
  expect(await select.evaluate((element) => element.getAttribute("style") === window.originalSelectStyle)).toBe(true);
  await page.locator("#targetScroller").evaluate((element) => { element.scrollTop = 30; });
  await aligned("searchSelect");
  await page.evaluate(() => window.scrollTo(0, 20));
  await aligned("searchSelect");
  await page.setViewportSize({ width: 520, height: 500 });
  await aligned("searchSelect");
  await page.locator("#otherSelect").focus();
  await aligned("otherSelect");
  await expect(title).toHaveText("Suggestions for Priority");
  await page.screenshot({ path: path.join(os.tmpdir(), "tabbyselect-target-context.png") });
  await page.keyboard.press("Escape");
  await expect(highlight).toBeHidden();
  await page.keyboard.type("Panama");
  await expect(highlight).toBeVisible();
  await page.locator("#otherSelect").evaluate((element) => element.remove());
  await expect(highlight).toBeHidden();
  await select.focus();
  await expect(highlight).toBeVisible();
  await setSettings({ manualEnabledOverride: false });
  await expect(page.locator("[data-tabby-select-host]")).toHaveCount(0);
  await setSettings({ manualEnabledOverride: true });
  await page.close();
});

test("wheel continuity ends at 200 ms at either list edge", async () => {
  const page = await context.newPage();
  await page.setContent("<select></select>");
  await page.addScriptTag({ path: path.join(extensionPath, "content/suggestion-view.js") });
  for (const direction of [1, -1]) {
    const result = await page.evaluate((deltaY) => {
      const view = TabbySelectContent.createSuggestionView({ queryLabel: "Search" });
      view.show({ select: document.querySelector("select"), query: "", pendingIndex: -1,
        suggestions: Array.from({ length: 60 }, (_, index) => ({ index, text: String(index) })) });
      const list = document.querySelector("[data-tabby-select-host]").shadowRoot.querySelector(".list");
      const wheel = (timeStamp, dy = deltaY) =>
        view.containsWheelEvent({ timeStamp, deltaY: dy, composedPath: () => [list] });
      list.scrollTop = 50;
      const start = wheel(0);
      list.scrollTop = deltaY > 0 ? list.scrollHeight : 0;
      const events = [start, wheel(199), wheel(398), wheel(598), wheel(599, -deltaY)];
      view.destroy();
      return events;
    }, direction);
    expect(result).toEqual([true, true, true, false, true]);
  }
  await page.close();
});

test("closes on wheel outside the candidate list without committing or preventing scrolling", async () => {
  await setSettings({ manualEnabledOverride: true, urlFilterEnabled: false, moveFocusAfterEnter: false });
  const page = await context.newPage();
  await page.goto(`http://127.0.0.1:${port}/allowed/keyboard`);
  await page.evaluate(() => {
    document.body.style.minHeight = "3000px";
    document.getElementById("many").setAttribute("aria-label", "Country");
  });
  await page.locator("#before").click();
  await page.locator("#many").focus();
  const root = page.locator("[data-tabby-select-host] .root");
  const highlight = page.locator("[data-tabby-select-host] .target-highlight");
  const list = page.locator("[data-tabby-select-host] .list");
  await page.keyboard.press("ArrowDown");
  await list.hover();
  await page.mouse.wheel(0, 120);
  await expect.poll(() => list.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
  await expect(root).toBeVisible();
  for (const delta of [60, -60]) {
    await page.evaluate(() => window.scrollTo(0, 500));
    await list.evaluate((element, dy) => {
      element.scrollTop = dy > 0 ? element.scrollHeight - element.clientHeight - 20 : 20;
    }, delta);
    await list.hover();
    await page.mouse.wheel(0, delta);
    await page.mouse.wheel(0, delta);
    // Allow the gesture to end before trying to scroll past the edge again.
    await page.waitForTimeout(250);
    await expect(root).toBeVisible();
    expect(await page.evaluate(() => window.scrollY)).toBe(500);
    await page.mouse.wheel(0, delta);
    await expect(root).toBeHidden();
    await expect.poll(() => page.evaluate(() => window.scrollY)).not.toBe(500);
    await expect(page.locator("#many")).toBeFocused();
    await page.keyboard.type("Option");
    await expect(root).toBeVisible();
  }
  // Scroll events without wheel input are not an exit trigger.
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(root).toBeVisible();
  await page.mouse.move(10, 100);
  await page.mouse.wheel(0, 180);
  await expect(root).toBeHidden();
  await expect(highlight).toBeHidden();
  await expect(page.locator("#many")).toBeFocused();
  await expect(page.locator("#many")).toHaveJSProperty("selectedIndex", 0);
  expect(await page.evaluate(() => window.eventCounts)).toEqual({ input: 0, change: 0 });
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  await page.keyboard.type("Option 02");
  await expect(page.locator("[data-tabby-select-host] .query")).toHaveValue("Option 02");
  await page.keyboard.press("Enter");
  await expect(page.locator("#many")).toHaveJSProperty("selectedIndex", 1);
  expect(await page.evaluate(() => window.eventCounts)).toEqual({ input: 1, change: 1 });
  // The title, search input, footer, root padding, and select are all outside.
  for (const selector of [".target-title", ".query", ".copyright", ".root", "select"]) {
    await page.keyboard.type("Option 03");
    await expect(root).toBeVisible();
    const target = selector === "select" ? page.locator("#many") :
      page.locator(`[data-tabby-select-host] ${selector}`);
    const box = await target.boundingBox();
    await page.mouse.move(box.x + (selector === ".root" ? 2 : box.width / 2),
      box.y + (selector === ".root" ? 2 : box.height / 2));
    await page.mouse.wheel(0, 25);
    await expect(root).toBeHidden();
    await expect(highlight).toBeHidden();
    await expect(page.locator("#many")).toBeFocused();
    await expect(page.locator("#many")).toHaveJSProperty("selectedIndex", 1);
    expect(await page.evaluate(() => window.eventCounts)).toEqual({ input: 1, change: 1 });
  }
  await page.keyboard.type("Option 03");
  await expect(page.locator("[data-tabby-select-host] .item")).toHaveCount(1);
  await list.hover();
  await page.mouse.wheel(0, 25);
  // A list without overflow closes even when the pointer is over the list.
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  await expect(root).toBeHidden();
  await expect(highlight).toBeHidden();
  await expect(page.locator("#many")).toHaveJSProperty("selectedIndex", 1);
  expect(await page.evaluate(() => window.eventCounts)).toEqual({ input: 1, change: 1 });
  await setSettings({ moveFocusAfterEnter: true });
  await page.close();
});

test("keeps wheel dismissal local to each frame document", async () => {
  await setSettings({ manualEnabledOverride: true, urlFilterEnabled: false });
  const page = await context.newPage();
  await page.goto(`http://127.0.0.1:${port}/allowed/frames`);
  for (const name of ["same", "cross", "nested", "blank", "srcdoc"]) {
    const frame = page.frame({ name });
    await frame.locator("#frameSelect").evaluate((element) => {
      element.setAttribute("aria-label", "Frame field");
      window.frameEvents = 0;
      element.addEventListener("change", () => window.frameEvents++);
    });
    await openFrameSuggestion(frame);
    await expect(frame.locator("[data-tabby-select-host] .target-title")).toHaveText("Suggestions for Frame field");
    await expect(frame.locator("[data-tabby-select-host] .target-highlight")).toBeVisible();
    await page.keyboard.type("Target");
    // A one-option list closes on wheel input even when targeted directly.
    expect(await frame.locator("[data-tabby-select-host] .list").evaluate((element) =>
      element.dispatchEvent(new WheelEvent("wheel", { bubbles: true, composed: true,
        cancelable: true, deltaY: 25 })))).toBe(true);
    await expect(frame.locator("[data-tabby-select-host] .root")).toBeHidden();
    await openFrameSuggestion(frame);
    await page.keyboard.type("Target");
    await expect(frame.locator("[data-tabby-select-host] .item")).toHaveCount(1);
    await expect(frame.locator("[data-tabby-select-host] .root")).toBeVisible();
    // Wheel events in the parent and siblings must not dismiss this frame's UI.
    await page.evaluate(() => document.body.dispatchEvent(new WheelEvent("wheel", { bubbles: true, deltaY: 10 })));
    await expect(frame.locator("[data-tabby-select-host] .root")).toBeVisible();
    await frame.evaluate(() => document.body.dispatchEvent(new WheelEvent("wheel", { bubbles: true, deltaY: 10, clientX: 0, clientY: 0 })));
    await expect(frame.locator("[data-tabby-select-host] .root")).toBeHidden();
    await expect(frame.locator("[data-tabby-select-host] .target-highlight")).toBeHidden();
    await expect(frame.locator("#frameSelect")).toBeFocused();
    await expect(frame.locator("#frameSelect")).toHaveJSProperty("selectedIndex", 0);
    expect(await frame.evaluate(() => window.frameEvents)).toBe(0);
  }
  await page.close();
});
