(() => {
  function dismissIdlePrompt() {
    for (const dialog of document.querySelectorAll(
      "ytd-popup-container ytd-confirm-dialog-renderer"
    )) {
      if (!dialog.getClientRects().length) continue;
      if (!/video paused[.\s]+continue watching\?/i.test(dialog.textContent)) {
        continue;
      }

      dialog.querySelector("#confirm-button button, button#confirm-button")?.click();
    }
  }

  new MutationObserver(dismissIdlePrompt).observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["hidden", "aria-hidden", "opened"]
  });
  dismissIdlePrompt();
})();
