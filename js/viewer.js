(function () {
  "use strict";

  var TOTAL_PAGES = 22;
  var current = 1;
  var flipping = false;
  var pageEls = {};
  var soundEnabled = readSetting("geometry-book-sound", "on") !== "off";
  var audioContext = null;
  var audioMaster = null;
  var noiseBuffer = null;
  var lastRevealAt = 0;
  var revealTimer = 0;

  var LESSONS = [
    "සරල රේඛාවක් ඇඳීම.",
    "වෘත්තයක් ඇඳීම.",
    "සරල රේඛා හා වෘත්ත ඇඳීම අභ්‍යාස.",
    "ලම්භ සමච්ඡේදකය.",
    "බාහිර ලක්ෂ්‍යක සිට සරල රේඛාවකට ලම්භකයක් ඇඳීම.",
    "සරල රේඛාවක් මත සිට එයට ලම්භකයක් ඇඳීම.",
    "ලම්භක අභ්‍යාස.",
    "කෝණ සමච්ඡේදකය ඇඳීම.",
    "කෝණමානය භාවිත නොකර කෝණ ඇඳීම.",
    "කෝණයක් පිටපත් කිරීම හා සමාන්තර රේඛාවක් ඇඳීම.",
    "සරල රේඛාවක් සමාන කොටස්වලට බෙදීම.",
    "කෝණ ඇඳීමේ අභ්‍යාස.",
    "ත්‍රිකෝණ ඇඳීම.",
    "ත්‍රිකෝණයක පරිවෘත්ත, අන්තර් වෘත්ත, බහිර් වෘත්ත ඇඳීම.",
    "ත්‍රිකෝණයක පරිවෘත්ත අභ්‍යාස.",
    "ත්‍රිකෝණයක අන්තර් වෘත්ත අභ්‍යාස.",
    "චතුරස්‍රයකට වර්ගඵලයෙන් සමාන ත්‍රිකෝණයක් ඇඳීම.",
    "විභාග ප්‍රශ්න පත්‍රයකින්.",
    "කවකටු පෙට්ටිය."
  ];

  function readSetting(key, fallback) {
    try {
      var value = window.localStorage.getItem(key);
      return value === null ? fallback : value;
    } catch (error) {
      return fallback;
    }
  }

  function saveSetting(key, value) {
    try { window.localStorage.setItem(key, value); } catch (error) {}
  }

  function syncLessonSoundSetting() {
    saveSetting("kk-sound", soundEnabled ? "on" : "off");
  }

  function unlockAudio() {
    if (!soundEnabled) return null;
    var AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;
    try {
      if (!audioContext) {
        audioContext = new AudioCtor();
        audioMaster = audioContext.createGain();
        audioMaster.gain.value = 0.8;
        audioMaster.connect(audioContext.destination);
        noiseBuffer = audioContext.createBuffer(1, audioContext.sampleRate, audioContext.sampleRate);
        var data = noiseBuffer.getChannelData(0);
        for (var i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      }
      if (audioContext.state === "suspended") audioContext.resume();
      return audioContext;
    } catch (error) {
      return null;
    }
  }

  function tone(f1, f2, duration, volume, delay, type) {
    var ctx = unlockAudio();
    if (!ctx || !audioMaster) return;
    var start = ctx.currentTime + (delay || 0);
    var oscillator = ctx.createOscillator();
    var gain = ctx.createGain();
    oscillator.type = type || "sine";
    oscillator.frequency.setValueAtTime(f1, start);
    if (f2 && f2 !== f1) oscillator.frequency.exponentialRampToValueAtTime(f2, start + duration);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume || 0.05, start + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(gain);
    gain.connect(audioMaster);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.025);
  }

  function playClick() {
    if (!soundEnabled) return;
    tone(940, 660, 0.055, 0.032, 0, "sine");
  }

  function playReveal() {
    if (!soundEnabled) return;
    tone(620, 620, 0.11, 0.04, 0, "triangle");
    tone(830, 830, 0.12, 0.035, 0.075, "triangle");
    tone(1100, 1100, 0.18, 0.028, 0.15, "triangle");
  }

  function playFlip() {
    if (!soundEnabled) return;
    var ctx = unlockAudio();
    if (ctx && audioMaster && noiseBuffer) {
      var source = ctx.createBufferSource();
      var filter = ctx.createBiquadFilter();
      var gain = ctx.createGain();
      var now = ctx.currentTime;
      source.buffer = noiseBuffer;
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(900, now);
      filter.frequency.exponentialRampToValueAtTime(2400, now + 0.13);
      filter.Q.value = 0.7;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.065, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);
      source.connect(filter);
      filter.connect(gain);
      gain.connect(audioMaster);
      source.start(now);
      source.stop(now + 0.28);
      tone(190, 120, 0.12, 0.035, 0.22, "sine");
      return;
    }
    try {
      var audio = new Audio("images/flip.wav");
      audio.volume = 0.32;
      audio.play();
    } catch (error) {}
  }

  function titleForPage(pageNumber) {
    if (pageNumber === 1) return "පිටකවරය";
    if (pageNumber === 2) return "පටුන";
    if (pageNumber === TOTAL_PAGES) return "දයාබර";
    return LESSONS[pageNumber - 3] || "පිටුව";
  }

  function srcForPage(pageNumber) {
    if (pageNumber === 1) return "pages/firstPage.html";
    if (pageNumber === TOTAL_PAGES) return "pages/page20.html";
    return "pages/page" + (pageNumber - 2) + ".html";
  }

  function buildToc(page) {
    var heading = document.createElement("div");
    heading.className = "toc-heading";
    heading.innerHTML = "<span class=\"toc-kicker\">6–11 ශ්‍රේණි</span><h1>පටුන</h1><p>කැරැවීමට අවශ්‍ය පාඩමක් තෝරන්න.</p>";

    var grid = document.createElement("div");
    grid.className = "toc-grid";
    LESSONS.forEach(function (title, index) {
      var button = document.createElement("button");
      button.type = "button";
      button.className = "toc-item";
      button.dataset.page = String(index + 3);
      button.innerHTML = "<span class=\"toc-number\">" + (index + 1) + "</span><span class=\"toc-text\"></span><svg class=\"toc-arrow\" aria-hidden=\"true\"><use href=\"#i-right\"></use></svg>";
      button.querySelector(".toc-text").textContent = title;
      button.addEventListener("click", function () {
        playClick();
        goToPage(Number(button.dataset.page), true);
      });
      grid.appendChild(button);
    });

    var toc = document.createElement("div");
    toc.className = "toc-page";
    toc.appendChild(heading);
    toc.appendChild(grid);
    page.appendChild(toc);
  }

  function createPages() {
    var host = document.getElementById("pagesHost");
    for (var pageNumber = 1; pageNumber <= TOTAL_PAGES; pageNumber++) {
      var page = document.createElement("section");
      page.className = "book-page";
      page.id = "page" + pageNumber;
      page.setAttribute("aria-label", "පිටුව " + pageNumber + " — " + titleForPage(pageNumber));
      if (pageNumber === 2) buildToc(page);
      pageEls[pageNumber] = page;
      host.appendChild(page);
    }
    pageEls[1].classList.add("is-visible");
  }

  function enhanceFrame(frame, pageNumber) {
    var doc;
    try { doc = frame.contentDocument; } catch (error) { return; }
    if (!doc || !doc.body || doc.__geometryBookEnhanced) return;
    if (doc.location && doc.location.href === "about:blank") return;

    doc.__geometryBookEnhanced = true;
    doc.documentElement.setAttribute("data-theme", "light");
    doc.documentElement.style.setProperty("--font-body", "\"Nirmala UI\", \"Noto Sans Sinhala\", \"Iskoola Pota\", system-ui, sans-serif");
    doc.documentElement.style.setProperty("--font-display", "\"Nirmala UI\", \"Noto Serif Sinhala\", \"Iskoola Pota\", serif");

    if (!doc.getElementById("geometry-book-style")) {
      var style = doc.createElement("style");
      style.id = "geometry-book-style";
      style.textContent = [
        "html,body{background:#eef5f1 !important;}",
        "#say{font-size:15px !important;line-height:1.7 !important;height:auto !important;min-height:92px !important;max-height:210px !important;}",
        "#tray{scrollbar-width:thin;scrollbar-color:#9dbbb2 transparent;}",
        ".tool{font-size:15px !important;min-height:44px !important;}",
        ".row .tool{font-size:14px !important;}",
        "@media(max-width:600px){#say{font-size:15.5px !important;max-height:none !important;}.tool{min-height:46px !important;}}",
        "@media(max-width:900px) and (max-height:520px){body{padding:0 !important;}#scaler{height:100dvh !important;}#box{height:100dvh !important;}#top{height:48px !important;flex:none !important;}#main{height:calc(100dvh - 48px) !important;flex-direction:row !important;}#paper{width:auto !important;height:100% !important;max-width:calc(100% - 220px) !important;aspect-ratio:auto !important;flex:1 1 auto !important;min-width:0 !important;}#tray{width:220px !important;height:100% !important;overflow-y:auto !important;border-top:0 !important;border-left:1px solid var(--edge) !important;}#say{min-height:80px !important;max-height:140px !important;}}"
      ].join("");
      doc.head.appendChild(style);
    }

    var hasLessonAudio = !!doc.getElementById("soundBtn") && /AudioContext/.test(doc.documentElement.innerHTML);
    var lastActionAt = 0;

    doc.addEventListener("pointerdown", function () { unlockAudio(); }, true);
    doc.addEventListener("click", function (event) {
      unlockAudio();
      var target = event.target;
      var soundButton = target && target.closest ? target.closest("#soundBtn") : null;
      if (soundButton) {
        window.setTimeout(function () {
          var enabled = soundButton.getAttribute("aria-pressed") !== "false";
          soundEnabled = enabled;
          saveSetting("geometry-book-sound", enabled ? "on" : "off");
          updateSoundUI();
        }, 0);
        return;
      }
      lastActionAt = Date.now();
      if (!hasLessonAudio && target && target.closest) {
        var interactive = target.closest("button, input, select, a, [role='button']");
        if (interactive) playClick();
      }
    }, true);

    if (!hasLessonAudio) {
      var observer = new MutationObserver(function () {
        if (Date.now() - lastActionAt > 5000) return;
        window.clearTimeout(revealTimer);
        revealTimer = window.setTimeout(function () {
          var now = Date.now();
          if (now - lastRevealAt < 900) return;
          lastRevealAt = now;
          playReveal();
        }, 280);
      });
      observer.observe(doc.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["src", "display", "hidden", "class", "d", "points"]
      });
    }
  }

  function loadPage(pageNumber) {
    if (pageNumber === 2) return;
    var page = pageEls[pageNumber];
    if (!page) return;
    var existing = page.querySelector("iframe.lesson-frame");
    if (existing) return;

    syncLessonSoundSetting();
    var frame = document.createElement("iframe");
    frame.className = "lesson-frame";
    frame.title = titleForPage(pageNumber);
    frame.setAttribute("allow", "autoplay");
    frame.setAttribute("referrerpolicy", "no-referrer");
    frame.addEventListener("load", function () { enhanceFrame(frame, pageNumber); });
    frame.src = srcForPage(pageNumber);
    page.appendChild(frame);
  }

  function clearAnimation(page) {
    if (!page) return;
    page.classList.remove("page-enter-forward", "page-enter-back", "page-exit-forward", "page-exit-back");
  }

  function goToPage(target, direct) {
    target = Math.max(1, Math.min(TOTAL_PAGES, Number(target) || 1));
    if (flipping || target === current || !pageEls[target]) return;

    flipping = true;
    var oldPage = pageEls[current];
    var nextPage = pageEls[target];
    var forward = target > current;
    loadPage(target);
    playFlip();

    clearAnimation(oldPage);
    clearAnimation(nextPage);
    oldPage.classList.add(forward ? "page-exit-forward" : "page-exit-back");
    nextPage.classList.add("is-visible", forward ? "page-enter-forward" : "page-enter-back");

    current = target;
    updateUI();
    document.getElementById("readerStatus").textContent = "පිටුව " + current + " — " + titleForPage(current);

    var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.setTimeout(function () {
      oldPage.classList.remove("is-visible");
      clearAnimation(oldPage);
      clearAnimation(nextPage);
      flipping = false;
    }, reduced ? 0 : 390);
  }

  function nxt() { goToPage(current + 1, false); }
  function bac() { goToPage(current - 1, false); }
  function first() { goToPage(1, false); }

  function rset() {
    playClick();
    if (current === 2) {
      var toc = document.querySelector(".toc-page");
      if (toc) toc.scrollTop = 0;
      return;
    }
    var frame = pageEls[current] && pageEls[current].querySelector("iframe.lesson-frame");
    if (frame) {
      syncLessonSoundSetting();
      frame.src = frame.src;
    }
  }

  function updateUI() {
    document.getElementById("pageNumber").textContent = "පිටුව " + current + " / " + TOTAL_PAGES;
    document.getElementById("pageTitle").textContent = titleForPage(current);
    document.getElementById("progressFill").style.width = ((current / TOTAL_PAGES) * 100) + "%";
    document.getElementById("backBtn").disabled = current === 1;
    document.getElementById("nextBtn").disabled = current === TOTAL_PAGES;
    document.getElementById("zoomButton").disabled = current === 2;
    document.getElementById("zoomButton").title = current === 2 ? "පටුන පිටුව ලොකු කළ හැකියි" : "පිටුව ලොකුවෙන් බලන්න";
  }

  function updateSoundUI() {
    var button = document.getElementById("soundButton");
    button.setAttribute("aria-pressed", String(soundEnabled));
    button.title = soundEnabled ? "ශබ්දය අක්‍රිය කරන්න" : "ශබ්දය සක්‍රිය කරන්න";
    document.getElementById("soundIcon").setAttribute("href", soundEnabled ? "#i-volume" : "#i-mute");
    document.getElementById("soundLabel").textContent = soundEnabled ? "ශබ්දය" : "නිහඬ";
  }

  function syncLoadedLessonSound() {
    Object.keys(pageEls).forEach(function (key) {
      var frame = pageEls[key].querySelector("iframe.lesson-frame");
      if (!frame) return;
      var doc;
      try { doc = frame.contentDocument; } catch (error) { return; }
      var button = doc && doc.getElementById("soundBtn");
      if (!button) return;
      var childEnabled = button.getAttribute("aria-pressed") !== "false";
      if (childEnabled !== soundEnabled) button.click();
    });
  }

  function setSoundEnabled(value) {
    soundEnabled = !!value;
    saveSetting("geometry-book-sound", soundEnabled ? "on" : "off");
    syncLessonSoundSetting();
    updateSoundUI();
    syncLoadedLessonSound();
    if (soundEnabled) {
      unlockAudio();
      tone(520, 780, 0.09, 0.04, 0, "triangle");
    }
  }

  function fitBook() {
    var stage = document.getElementById("bookViewport");
    var sizer = document.getElementById("bookSizer");
    var design = document.getElementById("bookDesign");
    var mobile = window.innerWidth <= 900;
    if (mobile) {
      sizer.style.width = "100%";
      sizer.style.height = "100%";
      design.style.width = "100%";
      design.style.height = "100%";
      design.style.transform = "none";
      return;
    }
    var css = window.getComputedStyle(stage);
    var availableWidth = stage.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight);
    var availableHeight = stage.clientHeight - parseFloat(css.paddingTop) - parseFloat(css.paddingBottom);
    var scale = Math.min(1, availableWidth / 900, availableHeight / 650);
    scale = Math.max(0.2, scale);
    sizer.style.width = (900 * scale) + "px";
    sizer.style.height = (650 * scale) + "px";
    design.style.width = "900px";
    design.style.height = "650px";
    design.style.transform = "scale(" + scale + ")";
  }

  function openZoom() {
    if (current === 2) return;
    var dialog = document.getElementById("zoomDialog");
    var frame = document.getElementById("zoomFrame");
    var wanted = srcForPage(current);
    if (frame.dataset.page !== String(current)) {
      syncLessonSoundSetting();
      frame.dataset.page = String(current);
      frame.src = wanted;
    }
    if (!dialog.open) dialog.showModal();
  }

  function closeZoom() {
    var dialog = document.getElementById("zoomDialog");
    if (dialog.open) dialog.close();
  }

  function bindEvents() {
    document.getElementById("backBtn").addEventListener("click", function () { playClick(); bac(); });
    document.getElementById("nextBtn").addEventListener("click", function () { playClick(); nxt(); });
    document.getElementById("tocBtn").addEventListener("click", function () { playClick(); goToPage(2, true); });
    document.getElementById("resetButton").addEventListener("click", rset);
    document.getElementById("soundButton").addEventListener("click", function () { setSoundEnabled(!soundEnabled); });
    document.getElementById("zoomButton").addEventListener("click", openZoom);
    document.getElementById("zoomClose").addEventListener("click", closeZoom);

    var dialog = document.getElementById("zoomDialog");
    dialog.addEventListener("click", function (event) {
      if (event.target === dialog) closeZoom();
    });

    var zoomFrame = document.getElementById("zoomFrame");
    zoomFrame.addEventListener("load", function () { enhanceFrame(zoomFrame, current); });

    window.addEventListener("resize", fitBook);
    window.addEventListener("orientationchange", fitBook);
    window.addEventListener("pointerdown", unlockAudio, { once: true });
    window.addEventListener("keydown", function (event) {
      if (dialog.open) return;
      if (event.key === "ArrowRight") { event.preventDefault(); nxt(); }
      else if (event.key === "ArrowLeft") { event.preventDefault(); bac(); }
      else if (event.key === "Home") { event.preventDefault(); first(); }
    });
  }

  createPages();
  syncLessonSoundSetting();
  updateSoundUI();
  updateUI();
  bindEvents();
  loadPage(1);
  fitBook();

  window.nxt = nxt;
  window.bac = bac;
  window.first = first;
  window.rset = rset;
  window.lod = function () {};
  window.contclick = function (element) { if (element && element.dataset.page) goToPage(Number(element.dataset.page), true); };
  window.contmove = function () {};
  window.contout = function () {};
  window.fsound2 = function () { setSoundEnabled(!soundEnabled); };
  window.AreaBook = {
    playClick: playClick,
    playReveal: playReveal,
    playFlip: playFlip,
    unlockAudio: unlockAudio,
    goToPage: goToPage,
    getCurrentPage: function () { return current; },
    get soundEnabled() { return soundEnabled; }
  };
})();
