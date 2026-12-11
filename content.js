/* global HashtagRules */
(() => {
  const legacyEditor = '[contenteditable="true"][data-testid^="tweetTextarea_"]';
  const editorCandidates = `${legacyEditor}, textarea`;
  const legacySubmit = '[data-testid="tweetButton"], [data-testid="tweetButtonInline"]';
  const submitCandidates = `${legacySubmit}, button, [role="button"], input[type="submit"]`;
  // These labels belong to X and may be in English or French.
  const editorLabels = new Set([
    "what's happening", "what’s happening", "post your reply", "add a comment",
    "quoi de neuf", "que se passe-t-il", "publiez votre réponse", "répondez",
    "ajouter un commentaire", "ajoutez un commentaire",
  ]);
  const submitLabels = new Set([
    "post", "post all", "reply", "publish", "poster", "tout poster", "publier", "tout publier", "répondre",
  ]);
  const insertionDelay = 500;
  let requiredTags;
  let settingsFailed = false;
  let settingsChanged = false;
  let insertionTimer;
  let inserting = false;
  let composingEditor;
  let notice;

  function isMessagingPage() {
    return /^\/(?:messages|chat|i\/chat)(?:\/|$)/u.test(location.pathname);
  }

  function normalizeLabel(label) {
    return label?.trim().toLowerCase().replace(/[\s.!?…]+$/u, "");
  }

  function isEditor(element) {
    if (element.matches(legacyEditor))
      return true;

    return element.matches("textarea") && ["aria-label", "placeholder"].some(attribute =>
      editorLabels.has(normalizeLabel(element.getAttribute(attribute)))
    );
  }

  function isSubmitButton(element) {
    if (element.matches(legacySubmit))
      return true;

    const label = normalizeLabel(element.textContent || element.value);
    if (submitLabels.has(label) || label === "schedule" || label === "programmer")
      return true;

    return element.matches('button[type="submit"], input[type="submit"]') &&
      submitLabels.has(normalizeLabel(element.getAttribute("aria-label")));
  }

  function isVisibleEditor(editor) {
    return isEditor(editor) && editor.checkVisibility({ visibilityProperty: true }) &&
      !editor.closest('[aria-hidden="true"], [hidden], [inert]');
  }

  function editorsIn(scope) {
    const dialog = scope.closest('[role="dialog"]');
    return [...scope.querySelectorAll(editorCandidates)].filter(editor =>
      editor.closest('[role="dialog"]') === dialog && isVisibleEditor(editor)
    );
  }

  function editorsForSubmit(button) {
    const dialog = button.closest('[role="dialog"]');
    if (dialog)
      return editorsIn(dialog);

    const form = button.form || button.closest("form");
    if (form)
      return editorsIn(form);

    for (let scope = button.parentElement; scope; scope = scope.parentElement) {
      if (scope.matches('main, [role="main"], body, html'))
        break;

      const editors = editorsIn(scope);
      if (editors.length)
        return editors;
      if (scope.matches("article, nav"))
        break;
    }

    return [];
  }

  function readDraft(editor) {
    if (editor.matches("textarea"))
      return editor.value;

    return editor.innerText;
  }

  function textOffset(editor, node, offset) {
    const range = document.createRange();
    range.selectNodeContents(editor);
    range.setEnd(node, offset);
    return range.toString().length;
  }

  function textPosition(editor, offset) {
    const walker = document.createTreeWalker(editor, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (offset <= node.length)
        return [node, offset];
      offset -= node.length;
    }
    return [editor, editor.childNodes.length];
  }

  function insertInEditable(editor, text) {
    const selection = document.getSelection();
    if (!selection)
      return;

    const { anchorNode, anchorOffset, focusNode, focusOffset } = selection;
    const hasSelection = editor.contains(anchorNode) && editor.contains(focusNode);
    const anchor = hasSelection ? textOffset(editor, anchorNode, anchorOffset) : 0;
    const focus = hasSelection ? textOffset(editor, focusNode, focusOffset) : 0;
    const blocks = editor.querySelectorAll('[data-block="true"]');
    const lastBlock = blocks[blocks.length - 1] || editor;
    const range = document.createRange();
    range.selectNodeContents(lastBlock);
    range.collapse(false);
    selection.removeAllRanges();
    selection.addRange(range);
    document.execCommand("insertText", false, text);

    // Controlled editors can replace their text nodes after receiving the input event.
    if (editor.contains(anchorNode) && editor.contains(focusNode))
      selection.setBaseAndExtent(anchorNode, anchorOffset, focusNode, focusOffset);
    else
      selection.setBaseAndExtent(...textPosition(editor, anchor), ...textPosition(editor, focus));
  }

  function appendTags(editor, draft, missing) {
    const text = (draft.trim() ? " " : "") + missing.join(" ");
    inserting = true;
    try {
      if (editor.matches("textarea")) {
        const { selectionStart, selectionEnd, selectionDirection, value } = editor;
        editor.setSelectionRange(value.length, value.length);
        document.execCommand("insertText", false, text);
        editor.setSelectionRange(selectionStart, selectionEnd, selectionDirection);
      } else {
        insertInEditable(editor, text);
      }
    } finally {
      inserting = false;
    }
  }

  function clearNotice() {
    notice?.element.remove();
    notice = undefined;
  }

  function showNotice(editor, text) {
    clearNotice();
    const element = document.createElement("div");
    element.className = "firefox-autohashtags-x-notice";
    element.lang = "en";
    element.setAttribute("role", "status");
    (editor.closest("label") || editor).after(element);
    element.textContent = text;
    notice = { editor, element };
  }

  function scheduleInsertion(editor) {
    clearTimeout(insertionTimer);
    if (!(editor instanceof Element) || !isEditor(editor) ||
      !requiredTags?.length || editor === composingEditor || isMessagingPage())
      return;

    insertionTimer = setTimeout(() => {
      if (document.activeElement !== editor || !isVisibleEditor(editor) ||
        editor === composingEditor || isMessagingPage())
        return;

      const draft = readDraft(editor);
      const missing = draft.trim() ? HashtagRules.missingTags(draft, requiredTags) : [];
      if (missing.length)
        appendTags(editor, draft, missing);
    }, insertionDelay);
  }

  function guard(event, editors) {
    for (const editor of editors) {
      const draft = readDraft(editor);
      const missing = requiredTags && HashtagRules.missingTags(draft, requiredTags);
      if (missing?.length === 0)
        continue;

      event.preventDefault();
      event.stopImmediatePropagation();
      editor.focus();
      if (missing && editor !== composingEditor) {
        appendTags(editor, draft, missing);
        const stillMissing = HashtagRules.missingTags(readDraft(editor), requiredTags);
        showNotice(editor, stillMissing.length ?
          `Add these hashtags before posting: ${stillMissing.join(" ")}` :
          "Required hashtags added. Review your draft, then post again.");
      } else {
        showNotice(editor, missing ? "Finish typing before posting." : settingsFailed ?
          "Reload the page to load settings." : "Wait for settings to load before posting.");
      }
      return;
    }
    if (editors.includes(notice?.editor))
      clearNotice();
  }

  window.addEventListener("click", event => {
    const button = event.target instanceof Element && event.target.closest(submitCandidates);
    if (button && !isMessagingPage() && isSubmitButton(button))
      guard(event, editorsForSubmit(button));
  }, true);

  window.addEventListener("submit", event => {
    if (!isMessagingPage() && event.target instanceof HTMLFormElement)
      guard(event, editorsIn(event.target));
  }, true);

  window.addEventListener("keydown", event => {
    if (event.key !== "Enter" || event.isComposing || !(event.ctrlKey || event.metaKey) ||
      isMessagingPage() || !(event.target instanceof Element))
      return;

    const editor = event.target.closest(editorCandidates);
    if (!editor || !isEditor(editor))
      return;

    const composer = editor.closest('[role="dialog"]') || editor.closest("form");
    guard(event, composer ? editorsIn(composer) : [editor]);
  }, true);

  window.addEventListener("input", event => {
    if (inserting || !(event.target instanceof Element) || !isEditor(event.target))
      return;
    if (notice?.editor === event.target)
      clearNotice();
    if (!event.isComposing)
      scheduleInsertion(event.target);
  }, true);

  window.addEventListener("focusin", event => scheduleInsertion(event.target), true);

  window.addEventListener("compositionstart", event => {
    if (event.target instanceof Element && isEditor(event.target)) {
      composingEditor = event.target;
      clearTimeout(insertionTimer);
    }
  }, true);

  window.addEventListener("compositionend", event => {
    if (event.target === composingEditor) {
      composingEditor = undefined;
      scheduleInsertion(event.target);
    }
  }, true);

  function useSettings(value) {
    requiredTags = HashtagRules.readTags(value);
    settingsFailed = false;
    clearNotice();
    scheduleInsertion(document.activeElement);
  }

  browser.storage.onChanged.addListener((changes, area) => {
    if (area === "local" && Object.hasOwn(changes, "settings")) {
      settingsChanged = true;
      useSettings(changes.settings.newValue);
    }
  });

  browser.storage.local.get("settings").then(({ settings: value }) => {
    if (!settingsChanged)
      useSettings(value);
  }, () => {
    if (!settingsChanged)
      settingsFailed = true;
  });
})();
