(() => {
  const surfaces = "ytd-browse, ytd-search, #related, #secondary, ytd-watch-next-secondary-results-renderer";
  const cards = "ytd-rich-item-renderer, yt-lockup-view-model, ytd-video-renderer, " +
    "ytd-compact-video-renderer, ytd-radio-renderer, ytd-compact-radio-renderer, " +
    "ytd-playlist-renderer, ytd-compact-playlist-renderer";
  const radio = "ytd-radio-renderer, ytd-compact-radio-renderer";
  const collections = "yt-collection-thumbnail-view-model, .yt-lockup-view-model--collection-stack-2, " +
    ".yt-lockup-view-model-wiz--collection-stack-2, ytd-playlist-renderer, ytd-compact-playlist-renderer";
  const badges = "badge-shape, yt-badge-shape, .ytBadgeShapeText, .yt-badge-shape__text, " +
    ".yt-badge-shape-wiz__text, .badge-shape-wiz__text, yt-thumbnail-overlay-badge-view-model, " +
    "ytd-thumbnail-overlay-time-status-renderer";
  const hidden = "data-mixed-youtube-mix-card";
  const news = "data-mixed-youtube-breaking-news";
  const homeGrid = 'ytd-browse[page-subtype="home"] ytd-rich-grid-renderer > #contents';
  const rowWrappers = "ytd-rich-grid-row, ytd-rich-grid-row > #contents";
  const shelves = "ytd-rich-section-renderer, ytd-rich-shelf-renderer, grid-shelf-view-model, ytd-shelf-renderer";
  const shelfHeadings = "#rich-shelf-header, #header, #shelf-title, yt-shelf-header-layout, " +
    "h2, h3, #title, #title-text, [role='heading'], yt-formatted-string[title]";
  const pendingNews = new Set();
  const pending = new Set();
  let scheduled = false;

  function isMixLabel(label) {
    return /^(?:my )?mix$/i.test(label?.trim() ?? "");
  }

  function isMixCard(card) {
    if (card.matches(radio) || card.querySelector(radio)) return true;
    if (Array.from(card.querySelectorAll(badges)).some(badge =>
      isMixLabel(badge.textContent) ||
      isMixLabel(badge.getAttribute("aria-label")) ||
      isMixLabel(badge.getAttribute("title"))
    )) return true;

    const isCollection = card.matches(collections) || Boolean(card.querySelector(collections));
    for (const link of card.querySelectorAll("a[href]")) {
      if (!URL.canParse(link.href, location.href)) continue;
      const url = new URL(link.href, location.href);
      if (url.origin !== location.origin || !url.searchParams.get("list")?.startsWith("RD")) {
        continue;
      }
      if (url.pathname === "/playlist") return true;
      if (url.pathname === "/watch" && isCollection) return true;
      // Some search layouts use a regular video renderer for an explicitly labeled Mix.
      const linkLabel = link.getAttribute("aria-label") || link.textContent;
      if (url.pathname === "/watch" && url.searchParams.get("start_radio") === "1" &&
          /^(?:my )?mix\s*[-–—:]/i.test(linkLabel?.trim() ?? "")) {
        return true;
      }
    }
    return false;
  }

  function queueCard(card) {
    const tile = card.closest("ytd-rich-item-renderer") ?? card;
    pending.add(tile);
  }

  function queueShelf(shelf) {
    const grid = shelf.closest(homeGrid);
    if (!grid) return;

    // Find the item participating in the flattened Home grid.
    for (let item = shelf; item !== grid; item = item.parentElement) {
      const parent = item.parentElement;
      if (parent === grid || parent.matches(rowWrappers)) {
        pendingNews.add(item);
        return;
      }
    }
  }

  function isBreakingNews(item) {
    if (!item.closest(homeGrid)) return false;
    if (!item.matches(shelves) && !item.querySelector(shelves)) return false;

    return Array.from(item.querySelectorAll(shelfHeadings)).some(heading => {
      const videoCard = heading.closest(cards);
      if (videoCard && videoCard !== item && item.contains(videoCard)) return false;

      return [heading.textContent, heading.getAttribute("title"), heading.getAttribute("aria-label")]
        .some(label => /^breaking\s+news$/i.test(label?.trim() ?? ""));
    });
  }

  function scan(element) {
    if (element.matches(cards)) queueCard(element);
    for (const card of element.querySelectorAll(cards)) queueCard(card);
    const shelfCandidates = `${shelves}, [${news}]`;
    if (element.matches(shelfCandidates)) queueShelf(element);
    for (const shelf of element.querySelectorAll(shelfCandidates)) queueShelf(shelf);
  }

  function flush() {
    scheduled = false;
    for (const card of pending) {
      if (!card.isConnected) continue;

      const isRecommendation = card.closest(surfaces) && !card.closest(
        "ytd-playlist-panel-renderer, ytd-playlist-panel-video-renderer, ytd-playlist-video-list-renderer"
      );
      card.toggleAttribute(hidden, Boolean(isRecommendation && isMixCard(card)));
    }
    pending.clear();
    for (const item of pendingNews) {
      if (item.isConnected) item.toggleAttribute(news, isBreakingNews(item));
    }
    pendingNews.clear();
  }

  function schedule() {
    if (scheduled || (pending.size === 0 && pendingNews.size === 0)) return;
    scheduled = true;
    requestAnimationFrame(flush);
  }

  const observer = new MutationObserver(records => {
    for (const record of records) {
      const target = record.target.nodeType === Node.ELEMENT_NODE
        ? record.target : record.target.parentElement;
      const card = target?.closest(cards);
      if (card) queueCard(card);
      const shelf = target?.closest(`${shelves}, [${news}]`);
      if (shelf) queueShelf(shelf);
      if (card) continue;
      for (const node of record.addedNodes) {
        if (node.nodeType === Node.ELEMENT_NODE) scan(node);
      }
    }
    schedule();
  });
  observer.observe(document.body, {
    childList: true,
    characterData: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["href", "aria-label", "title"]
  });

  function scanPage() {
    scan(document.body);
    schedule();
  }

  document.addEventListener("yt-navigate-finish", scanPage);
  scanPage();
})();
