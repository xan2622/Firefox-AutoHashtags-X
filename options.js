/* global HashtagRules */
const form = document.querySelector("form");
const tagsInput = document.querySelector("#tags");
const saveButton = form.querySelector("button");
const feedback = document.querySelector("#feedback");

function showFeedback(message, error = false) {
  feedback.textContent = message;
  feedback.toggleAttribute("data-error", error);
}

async function loadOptions() {
  try {
    const { settings } = await browser.storage.local.get("settings");
    tagsInput.value = HashtagRules.readTags(settings).join(" ");
    saveButton.disabled = false;
  } catch {
    showFeedback("Could not load settings. Reopen this page to try again.", true);
  }
}

form.addEventListener("input", () => {
  tagsInput.removeAttribute("aria-invalid");
  if (!saveButton.disabled)
    showFeedback("");
});

form.addEventListener("submit", async event => {
  event.preventDefault();
  if (saveButton.disabled)
    return;

  const { tags, invalid } = HashtagRules.parseTags(tagsInput.value);
  if (invalid.length) {
    showFeedback(`Invalid hashtags: ${invalid.join(", ")}`, true);
    tagsInput.setAttribute("aria-invalid", "true");
    tagsInput.focus();
    return;
  }

  saveButton.disabled = true;
  tagsInput.readOnly = true;
  try {
    await browser.storage.local.set({ settings: { tags } });
    tagsInput.value = tags.join(" ");
    showFeedback("Settings saved.");
  } catch {
    showFeedback("Could not save settings. Try again.", true);
  } finally {
    saveButton.disabled = false;
    tagsInput.readOnly = false;
  }
});

loadOptions();
