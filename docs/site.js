(() => {
  "use strict";

  const GITHUB_URL = "https://github.com/apricotpersonallabo/tabbyselect";
  const LANGUAGE_STORAGE_KEY = "tabby-select-support-language";
  const translations = {
    ja: {
      installChrome: "Chrome に追加", installEdge: "Edge に追加", installFirefox: "Firefox に追加",
      homeMetaDescription: "TabbySelectは、Webページのselect要素をキーボードで素早く検索・選択できるブラウザ拡張機能です。",
      manualMetaDescription: "TabbySelectの設定方法、キーボード操作、Playgroundを掲載した利用マニュアルです。",
      privacyMetaDescription: "TabbySelectが端末内で処理する情報と、保存・共有・削除に関する方針を説明します。",
      homeTitle: "TabbySelect | サポート", manualTitle: "使い方 | TabbySelect", privacyTitle: "プライバシーポリシー | TabbySelect", homeAriaLabel: "TabbySelect ホーム", mainNavigation: "メインナビゲーション", navOverview: "概要", navManual: "使い方", navPrivacy: "プライバシー", navGitHub: "GitHub", switchLanguage: "英語に切り替える",
      heroEyebrow: "FOR FASTER FORMS", heroTitle: "長いドロップダウンを、迷わず選ぶ。", heroLead: "文字を入力して候補を絞り込み、キーボードだけで選択を完了。TabbySelectは、Webフォームのselect操作を軽快にします。", readManual: "使い方を見る", viewGitHub: "GitHubで見る", browserSupport: "Chrome・Edge・Firefox対応",
      featuresEyebrow: "SMALL TOOL, QUICK FLOW", featuresTitle: "フォーム入力の小さな手間を減らします", featureSearchTitle: "先頭一致・部分一致で検索", featureSearchText: "selectにフォーカスして文字を入力すると、一致する選択肢だけを表示します。設定で先頭一致・部分一致を選べます。", featureKeyboardTitle: "キーボードで完結", featureKeyboardText: "矢印キーで移動し、EnterまたはTabで確定。選択後のフォーム入力もスムーズです。", featureScopeTitle: "URLごとに制御", featureScopeText: "URLフィルターをオンにすると、対象URLをパターンで制限できます。初期設定はオフで、すべてのHTTP/HTTPSページが対象です。",
      flowEyebrow: "THREE STEPS", flowTitle: "使い始めるまで", flowOneTitle: "対象URLを設定", flowOneText: "対象を制限する場合は「URLフィルターを有効にする」をオンにし、1行1パターンで入力します。すべてのHTTP/HTTPSページで使う場合はオフのままにします。", flowTwoTitle: "トグルをオン", flowTwoText: "対象ページでツールバーアイコンを開き、拡張機能を有効にします。", flowThreeTitle: "文字を入力", flowThreeText: "Tabキーでselectへ移動し、検索文字を入力します。標準は部分一致で、先頭一致にも切り替えられます。", openFullManual: "詳しい手順とPlaygroundを開く →", contact: "お問い合わせ",
      manualEyebrow: "MANUAL & PLAYGROUND", manualHeading: "使い方", manualLead: "設定から基本操作までを順番に確認し、ページ下部のPlaygroundで実際の動きを試せます。", tableOfContents: "目次", contents: "目次", tocSetup: "1. 初期設定", tocKeyboard: "2. キーボード操作", tocPlayground: "3. Playground", tocLimitations: "4. 対象と制限",
      welcomeInstallText: "初回インストール後、新しいタブでWelcomeページが開きます。基本操作を確認し、「設定を開く」または「マニュアルを見る」へ進めます。「閉じる」でWelcomeタブを閉じられます。更新時やブラウザ起動時には自動表示しません。インストール前から開いていたページでは、必要に応じて再読み込みしてください。",
      setupTitle: "初期設定", setupOneTitle: "設定ページを開く", setupOneText: "ツールバーのTabbySelectアイコンをクリックし、「設定ページを開く」を選択します。", setupTwoTitle: "有効URLを指定する", setupTwoText: "「URLフィルターを有効にする」は初期設定でオフです。オンのときのみ、1行ずつ入力したURLパターンに一致するページに対象を制限します。*は任意の文字列に一致します。オフまたは空欄の場合は、すべてのHTTP/HTTPSページが対象です。オフでは入力欄を編集できませんが、保存済みパターンは保持されます。設定変更は開いているページとiframeにも反映されます。既存ユーザーも更新後は、チェックをオンにするまで保存済みパターンを適用しません。", setupSearchTitle: "検索方式を選ぶ", setupSearchText: "設定ページの「検索方式」で先頭一致または部分一致（標準）を選びます。Ja は先頭一致で Japan に、pan は部分一致で Japan に一致します。大文字・小文字は区別しません。変更は自動保存され、開いているページとiframeにも反映されます。", setupPickerTitle: "候補UIの表示", setupPickerText: "「マウスクリックで候補UIを表示する」は初期設定でオンです。オフにするとマウスクリックでは標準リストを使用します。Tabなどのキーボード操作やタッチ操作では候補UIを開きます。ページ遷移後、操作するまでは、自動フォーカスやスクリプトによるフォーカスでは開きません。操作後のプログラムによるフォーカスでは開きます。", setupThreeTitle: "対象ページでオンにする", setupThreeText: "アイコンを再度クリックし、ポップアップのトグルをオンにします。設定変更は開いているページにも反映されます。",
      settingsFileTitle: "設定のインポート・エクスポート", settingsFileText: "設定画面の「エクスポート」で、URLフィルターのON/OFF、URLパターン、検索方式、マウスクリック時の候補表示、Enter確定後のフォーカス移動を tabbyselect-settings.toml に保存できます。フィルターがオフでも保存済みパターンを含めます。「インポート」でファイルを選ぶと、含まれる項目だけを上書きして保存し、開いているページとiframeにも反映します。拡張機能全体のON/OFFとデバッグログ設定は変更しません。", settingsFileFormatText: "書き出した形式のTOMLファイルを読み込めます。値は1行の文字列配列、二重引用符の文字列、true/falseで記述し、空行と行全体のコメントにも対応します。URLパターンの空行と行頭・行末の空白は除去されます。不正な値や重複項目があるファイルは保存しません。",
      suggestionContextDescription: "候補UIを表示しているselectは青い枠で強調され、候補UIの上部に対象の項目名が表示されます。項目名を取得できない場合は「選択肢を検索」と表示します。候補一覧を上端・下端までスクロールしても、同じ方向の入力が200ミリ秒未満の間隔で続く間は候補UIを開いたままにし、背後のページも動かしません。200ミリ秒以上空けて再び端を越える方向に操作すると、候補UIを閉じてページをスクロールできます。最初から端にいてその先にスクロールした場合や、候補がすべて収まっている場合も閉じます。検索欄・項目名・余白・著作権表示上のホイール入力でも閉じます。閉じる際に未確定の候補は確定せず、元のselectにフォーカスを戻します。候補行のホバーは薄いグレーで表示し、キーボードの確定候補は青色を優先します。ホバーだけでは確定対象や選択値は変わりません。iframe内の候補UIは同じiframe内のホイール入力だけが対象です。",
      enterFocusDescription: "設定の「Enterで確定後、次のフィールドへ移動する」は初期設定でオンです。オフにすると、Enterで候補を確定して候補UIを閉じ、元のselectにフォーカスを残します。Tab／Shift+Tabの移動は変わりません。変更は自動保存され、開いている候補UIとiframeにも反映されます。",
      keyboardTitle: "キーボード操作", keyboardIntro: "Tabキーでselectへ移動すると、候補UIの検索欄がすぐ開きます。文字入力で絞り込み、矢印キーで移動、EnterまたはTabで確定できます。Escで閉じた後も次の有効なキーで再表示できます。IMEと全角文字に対応し、全角・半角は区別します。", keyboardTableLabel: "キーボード操作", keyCharacters: "文字入力", keyType: "設定した検索方式で一致する候補に絞り込む", keyArrows: "候補のハイライトを移動する", keyBackspace: "検索文字を1文字削除する", keyEscape: "検索をクリアし、空の状態でもう一度押すと候補を閉じる", keyEnter: "IME変換中は文字を確定する。文字確定後、もう一度押すと候補を確定する。設定がオンなら次へ移動する", keyTab: "候補を確定して通常どおり次へ移動する",
      playgroundIntro: "拡張機能を有効にした状態で、下の「練習を始める」ボタンからTabキーでselectへ移動してください。文字入力、候補移動、確定を試せます。", playgroundNote: "このページでは拡張機能の動作を再実装していません。通常のselect要素に対する実際の拡張機能の動作を確認できます。", startPractice: "練習を始める", countryLabel: "国・地域", departmentLabel: "部署", priorityLabel: "優先度", chooseOption: "選択してください", departmentAccounting: "経理", departmentDesign: "デザイン", departmentEngineering: "開発", departmentMarketing: "マーケティング", departmentSales: "営業", departmentSupport: "サポート", priorityLow: "低", priorityMedium: "中", priorityHigh: "高", priorityUrgent: "緊急", focusTarget: "次のフォーカス先", currentSelection: "現在の選択", nothingSelected: "まだ選択されていません。", eventHistory: "イベント履歴", noEvents: "まだイベントはありません。", eventMessage: "{field}: {value}（{type}）",
      limitationsTitle: "対象と制限", limitationNative: "対象はネイティブHTMLの単一選択selectです。独自UIのドロップダウンとselect[multiple]は対象外です。", limitationDom: "トップページとiframe内の通常DOMにあるselectが対象です。別ドメイン、入れ子、動的追加、about:blank・srcdocのiframeにも対応し、有効URLはトップページのURLで判定します。ページ側Shadow DOM内は対象外です。", limitationProtocol: "有効化できるのはhttp://またはhttps://のページです。ブラウザ設定ページなどでは動作しません。", limitationMouse: "標準のselect操作をマウスで使いたい場合は、設定でマウスクリック時の候補UI表示をオフにしてください。オンの場合は候補UIの項目をクリックして選択できます。", needHelpEyebrow: "NEED HELP?", needHelpTitle: "解決しない場合", needHelpText: "状況と対象ページのURLを添えてお問い合わせください。", contactUs: "問い合わせる",
      privacyEyebrow: "PRIVACY POLICY", privacyHeading: "プライバシーポリシー", privacyUpdated: "最終更新日: 2026年9月22日", privacyIntro: "TabbySelectは、ネイティブHTML select要素のキーボード検索と、現在のページで拡張機能を有効にするかを判断するために必要な情報だけを端末内で処理します。",
      privacyProcessedTitle: "処理する情報", privacyProcessedUrl: "現在のタブURL。有効URLパターンとの照合とツールバーアイコンの状態表示に使用します。", privacyProcessedContent: "ネイティブselect要素の選択肢テキストと状態。候補の表示と絞り込みに使用します。", privacyProcessedActivity: "対象のselect要素でのキー入力、フォーカス、マウス・タッチ操作のイベント。候補UIの表示、検索、候補移動、選択確定に使用します。", privacyProcessedSettings: "有効URLパターン、有効・無効状態、デバッグ設定などの拡張機能設定。chrome.storage.localを使って端末内に保存します。",
      privacySharingTitle: "収集・送信・共有", privacySharingText: "TabbySelectは、これらの情報を開発者または第三者のサーバーへ送信、販売、共有しません。広告、解析、トラッキング、外部API、リモートコード、開発者が運用するサーバーは使用しません。",
      privacyRetentionTitle: "保存期間と削除", privacyRetentionText: "ページ内容、URL、キー入力は機能提供中だけ一時的に処理され、開発者には保存されません。拡張機能設定は端末内に残り、設定ページで変更するか、拡張機能をアンインストールすることで削除できます。",
      privacyPermissionsTitle: "ブラウザ権限", privacyPermissionsText: "storage権限は設定保存に、tabs権限とWebサイトへのアクセスはURL判定、アイコン更新、select要素への機能提供に使用します。権限はこの単一目的のためだけに使用します。",
      privacyChangesTitle: "ポリシーの変更", privacyChangesText: "機能またはデータ取扱いを変更する場合は、このページを更新し、最終更新日を変更します。", privacyContactTitle: "お問い合わせ", privacyContactText: "本ポリシーに関する質問は、apricot.personal.labo@gmail.com までお送りください。"
    },
    en: {
      installChrome: "Add to Chrome", installEdge: "Add to Edge", installFirefox: "Add to Firefox",
      homeMetaDescription: "TabbySelect is a browser extension that lets you quickly search and select native HTML select options with the keyboard.",
      manualMetaDescription: "Setup instructions, keyboard controls, limitations, and a live playground for TabbySelect.",
      privacyMetaDescription: "How TabbySelect processes information on your device, including storage, sharing, retention, and deletion.",
      homeTitle: "TabbySelect | Support", manualTitle: "Manual | TabbySelect", privacyTitle: "Privacy Policy | TabbySelect", homeAriaLabel: "TabbySelect home", mainNavigation: "Main navigation", navOverview: "Overview", navManual: "Manual", navPrivacy: "Privacy", navGitHub: "GitHub", switchLanguage: "Switch to Japanese",
      heroEyebrow: "FOR FASTER FORMS", heroTitle: "Find the right option without the scroll.", heroLead: "Type to narrow the list, then finish the selection without leaving your keyboard. TabbySelect makes native web forms feel faster.", readManual: "Read the manual", viewGitHub: "View on GitHub", browserSupport: "Available for Chrome, Edge, and Firefox",
      featuresEyebrow: "SMALL TOOL, QUICK FLOW", featuresTitle: "Less friction in every form", featureSearchTitle: "Prefix or contains search", featureSearchText: "Focus a select and type to filter matching options. Choose prefix or contains matching in settings.", featureKeyboardTitle: "Stay on the keyboard", featureKeyboardText: "Move with arrow keys and confirm with Enter or Tab to keep the form moving.", featureScopeTitle: "Control by URL", featureScopeText: "Turn on the URL filter to restrict pages with URL patterns. It is off by default, allowing all HTTP/HTTPS pages.",
      flowEyebrow: "THREE STEPS", flowTitle: "Get started", flowOneTitle: "Set target URLs", flowOneText: "To restrict pages, turn on Enable URL filter and enter one pattern per line. Leave the filter off to use all HTTP/HTTPS pages.", flowTwoTitle: "Turn it on", flowTwoText: "Open the toolbar icon on a target page and enable the extension.", flowThreeTitle: "Start typing", flowThreeText: "Use Tab to focus a select, then type your query. Contains matching is the default; prefix matching is also available.", openFullManual: "Open the full manual and playground →", contact: "Contact",
      manualEyebrow: "MANUAL & PLAYGROUND", manualHeading: "How to use", manualLead: "Follow the setup and controls, then try the extension on real select elements in the playground below.", tableOfContents: "Table of contents", contents: "Contents", tocSetup: "1. Setup", tocKeyboard: "2. Keyboard controls", tocPlayground: "3. Playground", tocLimitations: "4. Scope and limits",
      welcomeInstallText: "After the first installation, a welcome page opens in a new tab with basic instructions, Open settings, View the manual, and Close actions. It does not open automatically on updates or browser startup. Reload pages that were open before installation if needed.",
      setupTitle: "Setup", setupOneTitle: "Open settings", setupOneText: "Click the TabbySelect toolbar icon and choose “Open settings.”", setupTwoTitle: "Set enabled URLs", setupTwoText: "Enable URL filter is off by default. Turn it on to restrict the extension to URLs matching the patterns, one per line; * matches any text. When off or empty, all HTTP/HTTPS pages are eligible. While off, the pattern field is disabled and saved patterns are kept. Changes apply to open pages and their iframes. Existing users must also turn the filter on after updating to apply their saved patterns.", setupSearchTitle: "Choose a search mode", setupSearchText: "In settings, choose Prefix match or Contains match (default). Ja matches Japan in prefix mode; pan matches Japan in contains mode. Both modes ignore case. Changes are saved automatically and apply to open pages and their iframes.", setupPickerTitle: "Suggestion display", setupPickerText: "Show suggestions on mouse click is on by default. Turn it off to use the native select picker on mouse clicks. Keyboard and touch still open suggestions. After navigation, autofocus and scripted focus do not open suggestions until you interact with the page. Programmatic focus after interaction can open them.", setupThreeTitle: "Enable it on the page", setupThreeText: "Open the icon again and turn on the popup toggle. Setting changes also apply to pages already open.",
      settingsFileTitle: "Settings import / export", settingsFileText: "In settings, choose Export to save the URL filter state, URL patterns, search mode, mouse-click suggestion preference, and Enter focus preference to tabbyselect-settings.toml. Saved patterns are included even when the filter is off. Choose Import and select a file to overwrite and save only the included settings. Changes apply to open pages and iframes. The extension’s overall enabled state and debug logging remain unchanged.", settingsFileFormatText: "Imports support the exported TOML format: single-line string arrays, double-quoted strings, true/false, blank lines, and whole-line comments. Blank URL lines and leading or trailing whitespace are removed. Files with invalid values or duplicate settings are not saved.",
      suggestionContextDescription: "The select associated with the open suggestions is highlighted with a blue outline, and its field name appears above the search box. If no name is available, it shows “Search options.” When you reach either end of the list, suggestions stay open and the page stays still while wheel input continues in the same direction less than 200 ms apart. After a pause of at least 200 ms, scrolling past the end closes suggestions and lets the page scroll. Starting at an edge and scrolling outward or scrolling over a list that fits also closes suggestions. Closing restores focus to the select without confirming a pending option. Wheel input over the search box, field name, UI padding, or copyright closes it. Hovered options use a light gray background; the keyboard candidate keeps its blue highlight. Hovering does not change the pending option or selected value. For suggestions inside an iframe, only wheel input within that same iframe dismisses them.",
      enterFocusDescription: "In settings, “Move to the next field after confirming with Enter” is on by default. When off, Enter confirms the option, closes suggestions, and keeps focus on the same select. Tab and Shift+Tab navigation are unchanged. Changes are saved automatically and apply to open suggestion UIs and iframes.",
      keyboardTitle: "Keyboard controls", keyboardIntro: "Tab into a select to open its search field immediately. Type to filter, use arrows to navigate and Enter or Tab to confirm. After Escape closes the UI, another qualifying key can reopen it. IME and full-width text are supported.", keyboardTableLabel: "Keyboard controls", keyCharacters: "Text", keyType: "Filter options using the selected search mode", keyArrows: "Move the highlighted suggestion", keyBackspace: "Remove one character from the query", keyEscape: "Clear the query; press again while empty to close suggestions", keyEnter: "During IME conversion, confirm the text. Press again after conversion to confirm the option; move to the next field if enabled in settings", keyTab: "Confirm and continue with normal Tab navigation",
      playgroundIntro: "With the extension enabled, use Tab from the “Start practice” button to enter the selects below. Try typing, moving through suggestions, and confirming a value.", playgroundNote: "This page does not reimplement the extension. It uses ordinary select elements so you can test the real installed extension.", startPractice: "Start practice", countryLabel: "Country or region", departmentLabel: "Department", priorityLabel: "Priority", chooseOption: "Choose an option", departmentAccounting: "Accounting", departmentDesign: "Design", departmentEngineering: "Engineering", departmentMarketing: "Marketing", departmentSales: "Sales", departmentSupport: "Support", priorityLow: "Low", priorityMedium: "Medium", priorityHigh: "High", priorityUrgent: "Urgent", focusTarget: "Next focus target", currentSelection: "Current selection", nothingSelected: "Nothing selected yet.", eventHistory: "Event history", noEvents: "No events yet.", eventMessage: "{field}: {value} ({type})",
      limitationsTitle: "Scope and limits", limitationNative: "The extension supports native, single-choice HTML select elements. Custom dropdowns and select[multiple] are not supported.", limitationDom: "Selects in the top page and iframe light DOM are supported, including cross-origin, nested, dynamically added, about:blank, and srcdoc frames. Activation uses the top page URL. Page-owned Shadow DOM is not supported.", limitationProtocol: "Only http:// and https:// pages can be enabled. Browser settings pages are not supported.", limitationMouse: "To keep the native select picker on mouse clicks, disable mouse-triggered suggestions in settings. With it enabled, click a suggestion to select it.", needHelpEyebrow: "NEED HELP?", needHelpTitle: "Still stuck?", needHelpText: "Contact us with a description of the issue and the URL where it happened.", contactUs: "Contact support",
      privacyEyebrow: "PRIVACY POLICY", privacyHeading: "Privacy Policy", privacyUpdated: "Last updated: September 22, 2026", privacyIntro: "TabbySelect processes only the information needed to provide keyboard search for native HTML select elements and to determine whether the extension is enabled on the current page. Processing takes place on your device.",
      privacyProcessedTitle: "Information processed", privacyProcessedUrl: "The current tab URL, used to evaluate enabled URL patterns and display the correct toolbar icon.", privacyProcessedContent: "The text and state of native select options, used to display and filter suggestions.", privacyProcessedActivity: "Keyboard, focus, mouse and touch events on supported selects, used to open suggestions, search, navigate and confirm selections.", privacyProcessedSettings: "Extension settings such as URL patterns, enabled state, and debug preferences, stored locally using chrome.storage.local.",
      privacySharingTitle: "Collection, transmission, and sharing", privacySharingText: "TabbySelect does not transmit, sell, or share this information with the developer or third parties. It does not use advertising, analytics, tracking, external APIs, remote code, or developer-operated servers.",
      privacyRetentionTitle: "Retention and deletion", privacyRetentionText: "Page content, URLs, and keystrokes are processed temporarily while providing the feature and are not retained by the developer. Extension settings remain on your device until you change them or uninstall the extension.",
      privacyPermissionsTitle: "Browser permissions", privacyPermissionsText: "The storage permission saves settings. The tabs permission and website access are used to evaluate URLs, update the toolbar icon, and provide the feature on select elements. Permissions are used only for this single purpose.",
      privacyChangesTitle: "Changes to this policy", privacyChangesText: "If the feature or its data handling changes, this page and its last-updated date will be revised.", privacyContactTitle: "Contact", privacyContactText: "Questions about this policy may be sent to apricot.personal.labo@gmail.com."
    }
  };

  let currentLanguage = resolveInitialLanguage();
  const eventHistory = [];

  function resolveInitialLanguage() {
    try {
      const stored = localStorage.getItem(LANGUAGE_STORAGE_KEY);
      if (stored === "ja" || stored === "en") return stored;
    } catch {
      return navigator.language.toLowerCase().startsWith("ja") ? "ja" : "en";
    }
    return navigator.language.toLowerCase().startsWith("ja") ? "ja" : "en";
  }

  function translate(key) {
    return translations[currentLanguage][key] || translations.en[key] || key;
  }

  function applyLanguage(language) {
    currentLanguage = language;
    document.documentElement.lang = language;
    document.querySelectorAll("[data-i18n]").forEach((element) => {
      element.textContent = translate(element.dataset.i18n);
    });
    document.querySelectorAll("[data-i18n-aria-label]").forEach((element) => {
      element.setAttribute("aria-label", translate(element.dataset.i18nAriaLabel));
    });
    document.querySelectorAll("[data-i18n-content]").forEach((element) => {
      element.setAttribute("content", translate(element.dataset.i18nContent));
    });
    document.querySelectorAll("[data-language-toggle]").forEach((button) => {
      button.textContent = language === "ja" ? "EN" : "日本語";
      button.setAttribute("aria-label", translate("switchLanguage"));
    });
    renderPlayground();
  }

  function saveLanguage(language) {
    try {
      localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
    } catch {
      return;
    }
  }

  function renderPlayground() {
    const form = document.querySelector("[data-playground]");
    if (!form) return;
    const selects = Array.from(form.querySelectorAll("select"));
    const selected = selects.filter((select) => select.value).map((select) => `${translate(select.dataset.fieldKey)}: ${select.options[select.selectedIndex].text}`);
    const status = form.querySelector("[data-selection-status]");
    const log = form.querySelector("[data-event-log]");
    status.textContent = selected.length ? selected.join(" / ") : translate("nothingSelected");
    log.replaceChildren();
    if (!eventHistory.length) {
      const item = document.createElement("li");
      item.textContent = translate("noEvents");
      log.append(item);
      return;
    }
    eventHistory.slice(-8).reverse().forEach((entry) => {
      const item = document.createElement("li");
      item.textContent = translate("eventMessage").replace("{field}", translate(entry.fieldKey)).replace("{value}", entry.value).replace("{type}", entry.type);
      log.append(item);
    });
  }

  document.querySelectorAll("[data-github-link]").forEach((link) => {
    link.href = GITHUB_URL;
  });
  document.querySelectorAll("[data-language-toggle]").forEach((button) => {
    button.addEventListener("click", () => {
      const nextLanguage = currentLanguage === "ja" ? "en" : "ja";
      saveLanguage(nextLanguage);
      applyLanguage(nextLanguage);
    });
  });

  const playground = document.querySelector("[data-playground]");
  if (playground) {
    playground.querySelector("[data-playground-start]").addEventListener("click", (event) => event.currentTarget.focus());
    playground.querySelectorAll("select").forEach((select) => {
      ["input", "change"].forEach((type) => select.addEventListener(type, () => {
        eventHistory.push({ fieldKey: select.dataset.fieldKey, value: select.options[select.selectedIndex].text, type });
        renderPlayground();
      }));
    });
  }

  applyLanguage(currentLanguage);
})();
