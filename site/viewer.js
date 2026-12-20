"use strict";

const byId = id => document.getElementById(id);
const sipSwitch = byId("sip-switch");
sipSwitch.value = new URLSearchParams(location.search).get("switch") === "rustpbx" ? "rustpbx" : "fs";
function updateDialLinks() {
  for (const link of document.querySelectorAll("a[href^='/mjsip-call-test/']")) {
    const target = new URL(link.href);
    target.searchParams.set("switch", sipSwitch.value);
    link.href = target.pathname + target.search + target.hash;
  }
}
updateDialLinks();
sipSwitch.addEventListener("change", () => {
  const url = new URL(location.href);
  url.searchParams.set("switch", sipSwitch.value);
  history.replaceState(null, "", url);
  updateDialLinks();
});

function setupReader({ revisions, date, diagrams }) {
  const reader = byId("reader");
  const chapters = byId("chapters");
  const viewport = byId("viewport");
  const image = byId("diagram-image");
  const imageError = byId("image-error");
  const zoomOut = byId("zoom-out");
  const zoomIn = byId("zoom-in");
  const fit = byId("fit");
  const hint = byId("pan-hint");
  const notes = reader.querySelectorAll("[data-figures]");
  const magnifications = [720, 960, 1280, 1600, 2048, 2560];
  let zoomWidth = null;
  let drag = null;

  if (!diagrams.length) throw new Error("Empty diagram catalog");
  const references = Object.entries(revisions).map(([service, commit]) => `${service} ${commit}`);
  byId("revision").textContent = `本地源码 · ${date} ｜ ${references.join(" · ")}`;

  const chapterLinks = diagrams.map((diagram, index) => {
    const link = document.createElement("a");
    link.className = "chapter";
    link.href = "#" + diagram.id;
    const number = document.createElement("span");
    number.className = "chapter-number";
    number.textContent = String(index + 1).padStart(2, "0");
    number.setAttribute("aria-hidden", "true");
    link.append(number, diagram.title);
    const item = document.createElement("li");
    item.append(link);
    return item;
  });
  chapters.replaceChildren(...chapterLinks);
  reader.hidden = false;

  function syncZoom() {
    const baseWidth = viewport.clientWidth;
    if (zoomWidth !== null && zoomWidth <= baseWidth) zoomWidth = null;
    const isZoomed = zoomWidth !== null;
    const currentWidth = zoomWidth ?? baseWidth;
    const nextWidth = magnifications.find(width => width > currentWidth + 10);
    const previousWidth = magnifications.findLast(width => width < currentWidth && width > baseWidth + 10);
    if (isZoomed) image.style.setProperty("--diagram-width", zoomWidth + "px");
    else image.style.removeProperty("--diagram-width");
    viewport.classList.toggle("is-zoomed", isZoomed);
    zoomOut.disabled = !isZoomed;
    zoomIn.disabled = nextWidth === undefined;
    fit.textContent = isZoomed ? Math.round(100 * zoomWidth / baseWidth) + "%" : "适合宽度";
    fit.setAttribute("aria-pressed", String(!isZoomed));
    hint.hidden = !isZoomed;
    return { nextWidth, previousWidth };
  }

  function setZoom(width) {
    const proportion = zoomWidth === null ? 0 : viewport.scrollLeft / zoomWidth;
    const heightProportion = zoomWidth === null ? 0 : viewport.scrollTop / zoomWidth;
    zoomWidth = width ?? null;
    syncZoom();
    viewport.scrollTo({
      left: proportion * (zoomWidth ?? 0),
      top: heightProportion * (zoomWidth ?? 0)
    });
  }

  function setPageLink(link, diagram, prefix, suffix) {
    link.hidden = !diagram;
    if (diagram) {
      link.href = "#" + diagram.id;
      link.textContent = prefix + diagram.title + suffix;
    } else {
      link.removeAttribute("href");
      link.textContent = "";
    }
  }

  function revealChapter(link) {
    const track = chapters.getBoundingClientRect();
    const tab = link.getBoundingClientRect();
    if (tab.left < track.left) chapters.scrollLeft += tab.left - track.left - 4;
    if (tab.right > track.right) chapters.scrollLeft += tab.right - track.right + 4;
  }

  function showFigure() {
    const slug = location.hash.slice(1);
    const index = Math.max(0, diagrams.findIndex(diagram => diagram.id === slug));
    const diagram = diagrams[index];
    byId("figure-name").textContent = diagram.figureTitle ?? diagram.title;
    notes.forEach(section => {
      section.hidden = !section.dataset.figures.split(" ").includes(diagram.id);
    });
    byId("position").textContent = `${index + 1} / ${diagrams.length}`;
    byId("description").textContent = diagram.description;
    byId("open-svg").href = diagram.image;
    image.alt = (diagram.figureTitle ?? diagram.title) + "架构图";
    imageError.hidden = true;
    image.hidden = false;
    image.src = diagram.image;
    chapterLinks.forEach((item, itemIndex) => {
      const link = item.firstElementChild;
      if (index === itemIndex) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    });
    revealChapter(chapterLinks[index].firstElementChild);
    setPageLink(byId("previous"), diagrams[index - 1], "← ", "");
    setPageLink(byId("next"), diagrams[index + 1], "", " →");
    setZoom(null);
  }

  image.addEventListener("error", () => {
    image.hidden = true;
    imageError.hidden = false;
  });
  zoomIn.addEventListener("click", () => setZoom(syncZoom().nextWidth));
  zoomOut.addEventListener("click", () => setZoom(syncZoom().previousWidth));
  fit.addEventListener("click", () => setZoom(null));
  viewport.addEventListener("pointerdown", event => {
    if (zoomWidth === null || event.pointerType !== "mouse" || event.button !== 0) return;
    drag = { x: event.clientX + viewport.scrollLeft, y: event.clientY + viewport.scrollTop };
    viewport.setPointerCapture(event.pointerId);
    viewport.classList.add("is-dragging");
    event.preventDefault();
  });
  viewport.addEventListener("pointermove", event => {
    if (drag) viewport.scrollTo(drag.x - event.clientX, drag.y - event.clientY);
  });
  viewport.addEventListener("lostpointercapture", () => {
    drag = null;
    viewport.classList.remove("is-dragging");
  });

  window.addEventListener("hashchange", () => {
    showFigure();
    window.scrollTo(0, 0);
  });
  new ResizeObserver(syncZoom).observe(viewport);
  showFigure();
}

fetch("./diagrams.json", { cache: "no-cache" })
  .then(response => {
    if (!response.ok) throw new Error("Diagram catalog is unavailable");
    return response.json();
  })
  .then(setupReader)
  .catch(() => {
    const error = byId("load-error");
    error.textContent = "架构图目录载入失败，可刷新重试。";
    error.hidden = false;
  });
