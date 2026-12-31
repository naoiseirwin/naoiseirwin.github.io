/* Recent photos are embedded by Jekyll from _data/flickr.json.
   The public Flickr feed cannot be fetched from the browser (no CORS). */
(function () {
  "use strict";

  var root = document.getElementById("photo-carousel");
  var dataNode = document.getElementById("photo-carousel-data");
  if (!root || !dataNode) return;

  var photos;
  try {
    photos = JSON.parse(dataNode.textContent || "");
  } catch (error) {
    return;
  }
  if (!Array.isArray(photos)) return;

  photos = photos.filter(function (photo) {
    return photo && isHttps(photo.page) && isHttps(photo.src);
  });
  if (photos.length < 2) return;

  var frame = root.querySelector(".photo-carousel-frame");
  var track = root.querySelector(".photo-carousel-track");
  var caption = root.querySelector(".photo-carousel-caption");
  var count = root.querySelector(".photo-carousel-count");
  var controls = root.querySelector(".photo-carousel-controls");
  var prevBtn = root.querySelector(".photo-carousel-prev");
  var nextBtn = root.querySelector(".photo-carousel-next");
  var pauseBtn = root.querySelector(".photo-carousel-pause");
  var status = document.getElementById("photo-carousel-status");
  if (!frame || !track || !caption || !controls || !prevBtn || !nextBtn || !pauseBtn) return;

  var motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  var finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  var index = 0;
  var timer = 0;
  var userPaused = false;
  var hoverPaused = false;
  var focusPaused = false;
  var broken = Object.create(null);
  var animating = false;
  var queued = 0;
  var ADVANCE_MS = 7000;

  root.setAttribute("aria-roledescription", "carousel");
  controls.hidden = false;

  var centerImg = track.querySelector(".is-current img");
  if (!centerImg || centerImg.getAttribute("src") !== photos[0].src) {
    paintResting();
  } else {
    var slides = track.children;
    for (var i = 0; i < slides.length; i++) bindSlide(slides[i]);
  }
  place();
  syncPauseButton();
  updateText(false);
  armTimer();
  warmAhead();

  prevBtn.addEventListener("click", function () {
    step(-1, true);
  });
  nextBtn.addEventListener("click", function () {
    step(1, true);
  });
  pauseBtn.addEventListener("click", function () {
    userPaused = !userPaused;
    syncPauseButton();
    armTimer();
  });

  root.addEventListener("keydown", function (event) {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      step(-1, true);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      step(1, true);
    }
  });

  root.addEventListener("focusin", function () {
    focusPaused = true;
    stopTimer();
  });
  root.addEventListener("focusout", function (event) {
    if (root.contains(event.relatedTarget)) return;
    focusPaused = false;
    armTimer();
  });

  if (finePointer) {
    root.addEventListener("mouseenter", function () {
      hoverPaused = true;
      stopTimer();
    });
    root.addEventListener("mouseleave", function () {
      hoverPaused = false;
      armTimer();
    });
  }

  document.addEventListener("visibilitychange", armTimer);
  window.addEventListener("resize", function () {
    if (animating) return;
    place();
  });
  if (typeof motionQuery.addEventListener === "function") {
    motionQuery.addEventListener("change", function () {
      syncPauseButton();
      if (!animating) place();
      armTimer();
    });
  }

  function step(delta, announce) {
    var dir = delta > 0 ? 1 : -1;
    if (animating) {
      queued = dir;
      return;
    }
    var nextIndex = findAhead(index, dir);
    if (nextIndex === null) {
      degrade();
      return;
    }
    if (nextIndex === index) return;
    stopTimer();
    index = nextIndex;
    updateText(announce);
    if (motionQuery.matches) {
      paintResting();
      place();
      warmAhead();
      armTimer();
      return;
    }
    animate(dir);
  }

  function animate(dir) {
    var prevI = findAhead(index, -1);
    var nextI = findAhead(index, 1);
    var older = dir > 0 ? findAhead(prevI, -1) : findAhead(nextI, 1);
    if (prevI === null || nextI === null || older === null) {
      paintResting();
      place();
      armTimer();
      return;
    }

    var indices = dir > 0 ? [older, prevI, index, nextI] : [prevI, index, nextI, older];
    var startRoles = dir > 0 ? ["prev", "current", "next", "next"] : ["prev", "prev", "current", "next"];
    var endRoles = dir > 0 ? ["prev", "prev", "current", "next"] : ["prev", "current", "next", "next"];
    var startChild = dir > 0 ? 1 : 2;
    var endChild = dir > 0 ? 2 : 1;

    animating = true;
    paint(indices, startRoles);
    root.classList.add("is-ready");
    track.style.marginLeft = "0px";
    track.classList.remove("is-animated");
    var metrics = measure();
    if (!metrics) {
      finishNow(dir);
      return;
    }
    track.style.transform = shift(offsetFor(startChild, metrics));
    forceReflow();

    var settled = false;
    var timerId = 0;
    function finish() {
      if (settled) return;
      settled = true;
      window.clearTimeout(timerId);
      track.removeEventListener("transitionend", onEnd);
      track.classList.remove("is-animated");
      if (dir > 0) {
        if (track.firstElementChild) track.removeChild(track.firstElementChild);
      } else if (track.lastElementChild) {
        track.removeChild(track.lastElementChild);
      }
      animating = false;
      if (broken[index]) {
        var ahead = findAhead(index, 1);
        if (ahead === null || ahead === index) {
          degrade();
          return;
        }
        index = ahead;
        updateText(false);
        paintResting();
      }
      place();
      warmAhead();
      var queuedDir = queued;
      queued = 0;
      if (queuedDir) step(queuedDir, true);
      else armTimer();
    }
    function onEnd(event) {
      if (event.target !== track || event.propertyName !== "transform") return;
      finish();
    }

    track.addEventListener("transitionend", onEnd);
    track.classList.add("is-animated");
    for (var i = 0; i < track.children.length; i++) applyRole(track.children[i], endRoles[i]);
    track.style.transform = shift(offsetFor(endChild, metrics));
    timerId = window.setTimeout(finish, 700);
  }

  function finishNow(dir) {
    animating = false;
    paintResting();
    place();
    warmAhead();
    var queuedDir = queued;
    queued = 0;
    if (queuedDir) step(queuedDir, true);
    else armTimer();
    return dir;
  }

  function paintResting() {
    var prevI = findAhead(index, -1);
    var nextI = findAhead(index, 1);
    if (prevI === null || nextI === null) {
      degrade();
      return;
    }
    paint([prevI, index, nextI], ["prev", "current", "next"]);
  }

  function paint(indices, roles) {
    var fragment = document.createDocumentFragment();
    for (var i = 0; i < indices.length; i++) {
      fragment.appendChild(makeSlide(indices[i], roles[i]));
    }
    track.textContent = "";
    track.appendChild(fragment);
  }

  function makeSlide(photoIndex, role) {
    var photo = photos[photoIndex];
    var title = photo.title || "Untitled photograph";
    var el = document.createElement("a");
    el.href = photo.page;
    el.setAttribute("data-index", String(photoIndex));
    applyRole(el, role);
    var img = document.createElement("img");
    img.alt = title;
    img.decoding = "async";
    img.width = photo.width || 1024;
    img.height = photo.height || 683;
    el.appendChild(img);
    var hidden = document.createElement("span");
    hidden.className = "visually-hidden";
    hidden.textContent = " on Flickr";
    el.appendChild(hidden);
    bindImage(img, photo, photoIndex);
    return el;
  }

  function applyRole(el, role) {
    var current = role === "current";
    el.className = "photo-slide " + (current ? "is-current" : "is-side is-" + role);
    if (current) {
      el.removeAttribute("aria-hidden");
      el.removeAttribute("tabindex");
    } else {
      el.setAttribute("aria-hidden", "true");
      el.setAttribute("tabindex", "-1");
    }
  }

  function bindSlide(el) {
    var photoIndex = Number(el.getAttribute("data-index"));
    var img = el.querySelector("img");
    if (!img || !photos[photoIndex]) return;
    bindImage(img, photos[photoIndex], photoIndex);
  }

  function bindImage(img, photo, photoIndex) {
    if (img.getAttribute("data-bound") === "true") return;
    img.setAttribute("data-bound", "true");
    img.addEventListener("error", function () {
      if (!photo._triedFallback && isHttps(photo.fallback) && photo.fallback !== img.src) {
        photo._triedFallback = true;
        photo._src = photo.fallback;
        img.src = photo.fallback;
        return;
      }
      markBroken(photoIndex);
    });
    var src = photo._src || photo.src;
    if (img.getAttribute("src") !== src) img.src = src;
    if (img.complete && img.naturalWidth === 0) img.dispatchEvent(new Event("error"));
  }

  function markBroken(photoIndex) {
    if (broken[photoIndex]) return;
    broken[photoIndex] = true;
    if (animating) return;
    if (photoIndex === index) {
      var ahead = findAhead(index, 1);
      if (ahead === null || ahead === index) {
        degrade();
        return;
      }
      index = ahead;
      updateText(false);
    }
    paintResting();
    place();
  }

  function place() {
    root.classList.add("is-ready");
    track.classList.remove("is-animated");
    track.style.marginLeft = "0px";
    var metrics = measure();
    if (!metrics) return;
    track.style.transform = shift(offsetFor(1, metrics));
  }

  function measure() {
    var slide = track.querySelector(".photo-slide");
    if (!slide) return null;
    var slideW = slide.getBoundingClientRect().width;
    var frameW = frame.getBoundingClientRect().width;
    if (!slideW || !frameW) return null;
    return { slideW: slideW, frameW: frameW };
  }

  function offsetFor(childIndex, metrics) {
    return metrics.frameW / 2 - (childIndex * metrics.slideW + metrics.slideW / 2);
  }

  function shift(px) {
    return "translate3d(" + px + "px,0,0)";
  }

  function forceReflow() {
    return track.offsetWidth;
  }

  function updateText(announce) {
    var photo = photos[index];
    var title = (photo && photo.title) || "Untitled photograph";
    caption.textContent = title;
    if (count) count.textContent = (index + 1) + " of " + photos.length;
    if (announce && status) {
      status.textContent = title + ". Photo " + (index + 1) + " of " + photos.length + ".";
    }
  }

  function warmAhead() {
    var ahead = findAhead(index, 1);
    if (ahead === null) return;
    var photo = photos[ahead];
    var preload = new Image();
    preload.src = photo._src || photo.src;
  }

  function findAhead(from, delta) {
    if (from === null || from === undefined) return null;
    var seen = 0;
    var cursor = from;
    var stepDelta = delta > 0 ? 1 : -1;
    var hops = Math.abs(delta);
    var landed = from;
    while (hops > 0) {
      var found = false;
      while (seen < photos.length) {
        cursor = (cursor + stepDelta + photos.length) % photos.length;
        seen += 1;
        if (!broken[cursor]) {
          landed = cursor;
          found = true;
          break;
        }
      }
      if (!found) return null;
      hops -= 1;
      seen = 0;
    }
    return landed;
  }

  function armTimer() {
    stopTimer();
    if (motionQuery.matches || userPaused || hoverPaused || focusPaused || document.hidden || animating) return;
    timer = window.setInterval(function () {
      step(1, false);
    }, ADVANCE_MS);
  }

  function stopTimer() {
    if (!timer) return;
    window.clearInterval(timer);
    timer = 0;
  }

  function syncPauseButton() {
    var reduced = motionQuery.matches;
    pauseBtn.hidden = reduced;
    if (reduced) return;
    pauseBtn.textContent = userPaused ? "Play" : "Pause";
    pauseBtn.setAttribute("aria-pressed", userPaused ? "true" : "false");
    pauseBtn.setAttribute("aria-label", userPaused ? "Play slideshow" : "Pause slideshow");
  }

  function degrade() {
    stopTimer();
    animating = false;
    frame.hidden = true;
    if (caption.parentElement) caption.parentElement.hidden = true;
    controls.hidden = true;
    if (status) status.textContent = "";
  }

  function isHttps(url) {
    return typeof url === "string" && url.indexOf("https://") === 0;
  }
})();
