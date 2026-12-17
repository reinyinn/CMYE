(() => {
  let current = { id: null, count: null };
  const badge = document.createElement("span");
  badge.style.font = "inherit";
  badge.style.color = "inherit";
  badge.style.marginInlineStart = "6px";

const compactCount = new Intl.NumberFormat("en", {
  notation: "compact",
  maximumFractionDigits: 1
});

  function refresh() {
    const url = new URL(location.href);
    const id = url.pathname === "/watch" ? url.searchParams.get("v") : null;

    if (id !== current.id) {
      badge.remove();
      const request = { id, count: null };
      current = request;

      if (id) {
        chrome.runtime.sendMessage({ type: "get-dislike-count", videoId: id })
          .then((count) => {
            if (current !== request) return;
            request.count = count;
            refresh();
          })
          .catch(() => {});
      }
    }

    if (!Number.isInteger(current.count)) return;

    const button = document.querySelector(
	    "ytd-watch-metadata dislike-button-view-model button, " +
	    "ytd-watch-metadata #segmented-dislike-button button"
    );
    if (!button || badge.parentElement === button) return;

    badge.textContent = compactCount.format(current.count).toLowerCase();
    badge.title = `${current.count.toLocaleString()} dislikes`;
    button.append(badge);
  }

  new MutationObserver(refresh).observe(document.body, {
    childList: true,
    subtree: true
  });
  document.addEventListener("yt-navigate-finish", refresh);
  refresh();
})();
