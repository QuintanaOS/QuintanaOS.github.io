/* Progressive enhancement only: every word is readable without this file. */
(function () {
  "use strict";

  var root = document.documentElement;
  clearTimeout(window.qosFallback);
  root.classList.add("js");

  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var clamp = function (v, a, b) { return Math.min(b, Math.max(a, v)); };

  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  var finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
  var narrow = window.matchMedia("(max-width: 940px)");
  var pinnable = window.matchMedia("(min-width: 941px) and (min-height: 640px)");

  /* ---------- Mobile menu ---------- */
  var header = $(".site-header");
  var toggle = $(".nav-toggle");
  var nav = $("#primary-nav");

  var setMenu = function (open, returnFocus) {
    root.classList.toggle("menu-open", open);
    toggle.setAttribute("aria-expanded", String(open));
    $$("main, .site-footer, .skip-link, .dots").forEach(function (el) { el.inert = open; });
    if (open) {
      var first = $("a", nav);
      if (first) first.focus({ preventScroll: true });
    } else if (returnFocus) {
      toggle.focus({ preventScroll: true });
    }
  };
  var menuIsOpen = function () { return root.classList.contains("menu-open"); };

  if (toggle && nav) {
    toggle.addEventListener("click", function () { setMenu(!menuIsOpen(), false); });
    nav.addEventListener("click", function (e) {
      if (menuIsOpen() && e.target.closest("a")) setMenu(false, false);
    });
    document.addEventListener("keydown", function (e) {
      if (!menuIsOpen()) return;
      if (e.key === "Escape") { setMenu(false, true); return; }
      if (e.key !== "Tab") return;
      // Keep focus inside the header (logo, menu button, menu links).
      var items = $$("a, button", header);
      var i = items.indexOf(document.activeElement);
      var next = e.shiftKey ? i - 1 : i + 1;
      if (i === -1 || next < 0 || next >= items.length) {
        e.preventDefault();
        items[e.shiftKey ? items.length - 1 : 0].focus();
      }
    });
    narrow.addEventListener("change", function () { if (menuIsOpen()) setMenu(false, false); });
  }

  /* ---------- Section indicator (named by each section's existing label) ---------- */
  var sections = $$("[data-label]");
  var dotLinks = [];
  if (sections.length > 1) {
    var dots = document.createElement("div");
    dots.className = "dots";
    sections.forEach(function (section) {
      var a = document.createElement("a");
      a.href = "#" + section.id;
      a.setAttribute("aria-labelledby", section.getAttribute("data-label"));
      dots.appendChild(a);
      dotLinks.push(a);
    });
    document.body.appendChild(dots);
  }
  var navLinks = $$('.nav a[href^="#"]:not(.btn)');
  var currentId = null;
  var setCurrent = function (id) {
    if (id === currentId) return;
    currentId = id;
    [dotLinks, navLinks].forEach(function (list) {
      list.forEach(function (a) {
        if (a.getAttribute("href") === "#" + id) a.setAttribute("aria-current", "true");
        else a.removeAttribute("aria-current");
      });
    });
  };

  /* ---------- Reveals ---------- */
  var observe = "IntersectionObserver" in window;
  if (observe) {
    var revealer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var el = entry.target;
        if (el.classList.contains("portrait")) {
          el.classList.add("is-uncovered");
          el.classList.remove("is-covered");
        } else {
          el.classList.add("is-in");
        }
        revealer.unobserve(el);
      });
    }, { rootMargin: "0px 0px -8% 0px" });

    // Only hide what is still below the fold, so nothing visible ever blinks.
    $$("[data-reveal], .portrait").forEach(function (el) {
      if (el.getBoundingClientRect().top < window.innerHeight) return;
      if (el.classList.contains("portrait")) {
        if (reduce.matches) return;
        el.classList.add("is-covered");
      } else {
        el.classList.add("reveal");
      }
      revealer.observe(el);
    });
  }

  /* ---------- Scroll-linked state ---------- */
  var progress = $(".progress");
  var journey = $(".journey");
  var steps = journey ? $$(".step", journey) : [];
  var statements = $$(".statement");
  var portraits = $$(".portrait");
  var bio = $(".bio");
  var hovered = null;

  var update = function () {
    var y = window.scrollY;
    var vh = window.innerHeight;
    var max = root.scrollHeight - vh;

    header.classList.toggle("is-condensed", y > 24);

    if (sections.length) {
      var id = sections[0].id;
      sections.forEach(function (s) {
        if (s.getBoundingClientRect().top <= vh * 0.45) id = s.id;
      });
      if (y >= max - 2) id = sections[sections.length - 1].id;
      setCurrent(id);
    }

    // The highlighted statement is the one nearest the reading line.
    if (statements.length && !hovered) {
      var best = null;
      var bestDistance = Infinity;
      statements.forEach(function (s) {
        var r = s.getBoundingClientRect();
        var d = Math.abs(r.top + r.height / 2 - vh * 0.52);
        if (d < bestDistance && r.top < vh * 0.85 && r.bottom > vh * 0.15) { best = s; bestDistance = d; }
      });
      statements.forEach(function (s) { s.classList.toggle("is-active", s === best); });
    }

    if (reduce.matches) {
      if (journey) { journey.classList.remove("is-live"); journey.style.removeProperty("--p"); }
      portraits.forEach(function (p) { p.style.removeProperty("--shift"); });
      return;
    }

    if (progress) progress.style.transform = "scaleX(" + (max > 0 ? clamp(y / max, 0, 1) : 0) + ")";

    if (journey && steps.length) {
      var box = journey.getBoundingClientRect();
      var p;
      if (pinnable.matches) {
        p = clamp(-box.top / Math.max(1, box.height - vh), 0, 1);
        p = clamp(p / 0.85, 0, 1); // hold the finished journey briefly
      } else {
        var track = $(".track", journey).getBoundingClientRect();
        p = clamp((vh * 0.72 - track.top) / Math.max(1, track.height), 0, 1);
      }
      journey.classList.add("is-live");
      var reached = -1;
      steps.forEach(function (step, i) {
        // Line position of each step's marker, as a share of the track.
        var at = pinnable.matches ? i / steps.length : step.offsetTop / Math.max(1, step.parentNode.offsetHeight);
        var on = p >= at - 0.001 && (p > 0 || i === 0);
        step.classList.toggle("is-on", on);
        if (on) reached = i;
      });
      steps.forEach(function (step, i) { step.classList.toggle("is-current", i === reached); });
      journey.style.setProperty("--p", p.toFixed(4));
    }

    portraits.forEach(function (el) {
      var r = el.getBoundingClientRect();
      if (r.bottom < 0 || r.top > vh) return;
      var offset = clamp((r.top + r.height / 2 - vh / 2) / vh, -0.5, 0.5);
      el.style.setProperty("--shift", (offset * -36).toFixed(1) + "px");
    });

    if (bio) {
      var b = bio.getBoundingClientRect();
      bio.style.setProperty("--read", clamp((vh * 0.75 - b.top) / b.height, 0, 1).toFixed(4));
    }
  };

  var queued = false;
  var schedule = function () {
    if (queued) return;
    queued = true;
    requestAnimationFrame(function () { queued = false; update(); });
  };
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule);
  reduce.addEventListener("change", schedule);
  update();

  /* Statements also respond to pointer and tap. */
  statements.forEach(function (s) {
    var pick = function () {
      statements.forEach(function (o) { o.classList.toggle("is-active", o === s); });
    };
    s.addEventListener("pointerenter", function (e) {
      if (e.pointerType === "mouse") { hovered = s; pick(); }
    });
    s.addEventListener("pointerleave", function (e) {
      if (e.pointerType === "mouse") { hovered = null; schedule(); }
    });
    s.addEventListener("click", pick);
  });

  /* ---------- Card tilt and highlight ---------- */
  $$("[data-tilt]").forEach(function (card) {
    card.addEventListener("pointermove", function (e) {
      if (e.pointerType !== "mouse" || reduce.matches) return;
      var r = card.parentNode.getBoundingClientRect();
      var x = e.clientX - r.left;
      var y = e.clientY - r.top;
      card.style.setProperty("--mx", x.toFixed(0) + "px");
      card.style.setProperty("--my", y.toFixed(0) + "px");
      card.style.setProperty("--ry", ((x / r.width - 0.5) * 7).toFixed(2) + "deg");
      card.style.setProperty("--rx", ((0.5 - y / r.height) * 7).toFixed(2) + "deg");
    });
    card.addEventListener("pointerleave", function () {
      card.style.removeProperty("--rx");
      card.style.removeProperty("--ry");
    });
  });

  /* ---------- Magnetic email button ---------- */
  $$(".magnet").forEach(function (zone) {
    var target = zone.firstElementChild;
    zone.addEventListener("pointermove", function (e) {
      if (!finePointer.matches || reduce.matches) return;
      var r = zone.getBoundingClientRect();
      target.style.setProperty("--tx", ((e.clientX - r.left - r.width / 2) * 0.07).toFixed(1) + "px");
      target.style.setProperty("--ty", ((e.clientY - r.top - r.height / 2) * 0.22).toFixed(1) + "px");
    });
    zone.addEventListener("pointerleave", function () {
      target.style.removeProperty("--tx");
      target.style.removeProperty("--ty");
    });
  });

  /* ---------- Process network behind the hero ---------- */
  function field(canvas) {
    var ctx = canvas.getContext("2d");
    if (!ctx) return;
    var host = canvas.parentNode;
    var nodes = [], edges = [], pulses = [];
    var w = 0, h = 0, raf = 0, last = 0, visible = true;
    var pointer = { x: -999, y: -999, tx: -999, ty: -999 };
    var REACH = 190;

    function build() {
      var dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      w = host.clientWidth;
      h = host.clientHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Seeded, so the layout is the same on every visit and resize.
      var seed = 7;
      var rand = function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

      var gap = w < 700 ? 92 : 118;
      var cols = Math.ceil(w / gap) + 1;
      var rows = Math.ceil(h / gap) + 1;
      nodes = []; edges = []; pulses = [];
      for (var r = 0; r < rows; r++) {
        for (var c = 0; c < cols; c++) {
          var n = {
            bx: c * gap + (rand() - 0.5) * gap * 0.55,
            by: r * gap + (rand() - 0.5) * gap * 0.55,
            phase: rand() * Math.PI * 2,
            big: rand() > 0.86,
            x: 0, y: 0, heat: 0
          };
          nodes.push(n);
          if (c && rand() > 0.45) edges.push({ a: nodes[nodes.length - 2], b: n, across: true });
          if (r && rand() > 0.58) edges.push({ a: nodes[(r - 1) * cols + c], b: n, across: false });
        }
      }
      var count = w < 700 ? 5 : 11;
      for (var i = 0; i < count && edges.length; i++) {
        pulses.push({ edge: edges[Math.floor(rand() * edges.length)], t: rand(), speed: 0.22 + rand() * 0.3 });
      }
    }

    // Right-angled connector, like a process diagram.
    function route(e) {
      var a = e.a, b = e.b;
      if (e.across) { var mx = (a.x + b.x) / 2; return [a.x, a.y, mx, a.y, mx, b.y, b.x, b.y]; }
      var my = (a.y + b.y) / 2;
      return [a.x, a.y, a.x, my, b.x, my, b.x, b.y];
    }
    function along(p, t) {
      var lengths = [], total = 0, i;
      for (i = 0; i < 6; i += 2) {
        var l = Math.abs(p[i + 2] - p[i]) + Math.abs(p[i + 3] - p[i + 1]);
        lengths.push(l); total += l;
      }
      var d = t * total;
      for (i = 0; i < 3; i++) {
        if (d <= lengths[i] || i === 2) {
          var k = lengths[i] ? d / lengths[i] : 0;
          return [p[i * 2] + (p[i * 2 + 2] - p[i * 2]) * k, p[i * 2 + 1] + (p[i * 2 + 3] - p[i * 2 + 1]) * k];
        }
        d -= lengths[i];
      }
    }

    function draw(time, dt) {
      ctx.clearRect(0, 0, w, h);
      pointer.x += (pointer.tx - pointer.x) * 0.12;
      pointer.y += (pointer.ty - pointer.y) * 0.12;

      nodes.forEach(function (n) {
        var x = n.bx + Math.sin(time * 0.00032 + n.phase) * 9;
        var y = n.by + Math.cos(time * 0.00027 + n.phase) * 9;
        var dx = pointer.x - x, dy = pointer.y - y;
        var dist = Math.sqrt(dx * dx + dy * dy);
        n.heat = dist < REACH ? 1 - dist / REACH : 0;
        n.x = x + dx * n.heat * 0.16;
        n.y = y + dy * n.heat * 0.16;
      });

      ctx.lineWidth = 1;
      edges.forEach(function (e) {
        var heat = Math.max(e.a.heat, e.b.heat);
        var p = route(e);
        ctx.strokeStyle = heat > 0.04
          ? "rgba(98,190,77," + (0.16 + heat * 0.6).toFixed(3) + ")"
          : "rgba(184,193,212,0.2)";
        ctx.beginPath();
        ctx.moveTo(p[0], p[1]);
        ctx.lineTo(p[2], p[3]);
        ctx.lineTo(p[4], p[5]);
        ctx.lineTo(p[6], p[7]);
        ctx.stroke();
      });

      nodes.forEach(function (n) {
        var s = (n.big ? 9 : 4) + n.heat * 5;
        ctx.fillStyle = n.heat > 0.04 ? "rgba(98,190,77," + (0.4 + n.heat * 0.6).toFixed(3) + ")" : "rgba(184,193,212,0.34)";
        if (n.big) {
          ctx.strokeStyle = ctx.fillStyle;
          ctx.strokeRect(n.x - s / 2 - 2, n.y - s / 2 - 2, s + 4, s + 4);
        }
        ctx.fillRect(n.x - s / 2, n.y - s / 2, s, s);
      });

      pulses.forEach(function (pulse) {
        pulse.t += pulse.speed * dt;
        if (pulse.t > 1) {
          pulse.t = 0;
          var from = pulse.edge.b;
          var next = edges.filter(function (e) { return e.a === from; });
          pulse.edge = next.length
            ? next[Math.floor(Math.random() * next.length)]
            : edges[Math.floor(Math.random() * edges.length)];
        }
        var pt = along(route(pulse.edge), pulse.t);
        ctx.fillStyle = "rgba(98,190,77,0.22)";
        ctx.beginPath(); ctx.arc(pt[0], pt[1], 8, 0, 6.2832); ctx.fill();
        ctx.fillStyle = "#62be4d";
        ctx.beginPath(); ctx.arc(pt[0], pt[1], 2.6, 0, 6.2832); ctx.fill();
      });
    }

    function frame(time) {
      raf = requestAnimationFrame(frame);
      if (time - last < 32) return; // about 30 fps is plenty for a slow drift
      var dt = Math.min((time - last) / 1000, 0.05);
      last = time;
      draw(time, dt);
    }
    function sync() {
      var run = visible && !document.hidden && !reduce.matches;
      if (run && !raf) raf = requestAnimationFrame(frame);
      if (!run && raf) { cancelAnimationFrame(raf); raf = 0; }
    }

    build();
    draw(0, 0);
    canvas.classList.add("is-ready");

    host.addEventListener("pointermove", function (e) {
      if (reduce.matches) return;
      var r = canvas.getBoundingClientRect();
      pointer.tx = e.clientX - r.left;
      pointer.ty = e.clientY - r.top;
      if (pointer.x < -900) { pointer.x = pointer.tx; pointer.y = pointer.ty; }
    });
    var release = function () { pointer.tx = pointer.ty = pointer.x = pointer.y = -999; };
    host.addEventListener("pointerleave", release);
    host.addEventListener("pointercancel", release);
    host.addEventListener("pointerup", function (e) { if (e.pointerType !== "mouse") release(); });

    var resizeTimer = 0;
    window.addEventListener("resize", function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () {
        // Mobile browser bars resize the viewport on scroll; ignore small changes.
        if (host.clientWidth === w && Math.abs(host.clientHeight - h) < 120) return;
        build();
        draw(last, 0);
      }, 150);
    });
    if (observe) {
      new IntersectionObserver(function (entries) { visible = entries[0].isIntersecting; sync(); }).observe(canvas);
    }
    document.addEventListener("visibilitychange", sync);
    reduce.addEventListener("change", sync);
    sync();
  }

  var canvas = $(".field");
  if (canvas) {
    var start = function () {
      (window.requestIdleCallback || setTimeout)(function () { field(canvas); });
    };
    if (document.readyState === "complete") start();
    else window.addEventListener("load", start);
  }
})();
