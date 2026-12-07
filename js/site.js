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
    $$("main, .site-footer, .skip-link").forEach(function (el) { el.inert = open; });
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

  /* ---------- Active header link ---------- */
  var navLinks = $$('.nav a[href^="#"]:not(.btn)');
  var sections = navLinks.length ? $$("main > section") : [];
  var currentId = null;
  var setCurrent = function (id) {
    if (id === currentId) return;
    currentId = id;
    navLinks.forEach(function (a) {
      if (a.getAttribute("href") === "#" + id) a.setAttribute("aria-current", "true");
      else a.removeAttribute("aria-current");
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
      var id = "";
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
      el.style.setProperty("--shift", (offset * -20).toFixed(1) + "px");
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

  /* ---------- Card tilt ---------- */
  $$("[data-tilt]").forEach(function (card) {
    card.addEventListener("pointermove", function (e) {
      if (e.pointerType !== "mouse" || reduce.matches) return;
      var r = card.parentNode.getBoundingClientRect();
      var x = e.clientX - r.left;
      var y = e.clientY - r.top;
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

  /* ---------- Process network behind the hero and the About header ---------- */
  // Everything worth adjusting is here.
  var FIELD = {
    FPS: 30,                // frame cap
    MAX_NODES: 90,          // hard cap on dots
    MIN_GAP: 118,           // closest dot spacing, px
    DPR: 1.5,               // canvas resolution cap
    TINT: [149, 155, 168],  // Ink Navy #14213D, 55% tint
    LEAF: [98, 190, 77],    // Toned Leaf #62BE4D
    LINE: 0.22,             // line opacity at rest
    DOT: 0.22,              // dot opacity at rest
    LEAF_LINE: 0.38,        // line opacity at the pointer
    LEAF_DOT: 0.35,         // dot opacity at the pointer
    RADIUS: 170,            // pointer reach, px
    PULL: 5,                // furthest a dot moves toward the pointer, px
    EASE: 0.08,             // share of the remaining distance covered per frame
    DRIFT: 4,               // drift distance, px
    DRIFT_SPEED: 0.0001,    // radians per ms, about one cycle a minute
    CLEAR: 32,              // empty margin around text, px
    FEATHER: 64,            // soft edge beyond that margin, px
    LEFT_FADE: 0.85,        // extra fade on the left side, screens 900px and up
    PULSE_COUNT: 8,         // most travelling dots at once
    PULSE_SECONDS: 3.6,     // time to cross one line
    PULSE_OPACITY: 0.45,    // peak opacity
    PULSE_SIZE: 2.5,        // radius, px
    PULSE_LINES: 4,         // most lines one dot travels before it is gone
    PULSE_FADE: 0.6,        // fade in and out, as a share of one line
    FLASH_SECONDS: 0.5,     // how long a passed node stays lit
    FLASH_OPACITY: 0.45,    // peak opacity of a lit node
    FLASH_GROW: 0.6         // extra radius while lit, px
  };

  function field(canvas) {
    var ctx = canvas.getContext("2d");
    if (!ctx) return;
    var host = canvas.parentNode;
    var mask = document.createElement("canvas");
    var nodes = [], edges = [];
    var keepout = [], starts = [], pulses = [];
    var w = 0, h = 0, dpr = 1, raf = 0, last = 0, clock = 0, visible = true;
    var pointer = null;

    // Static on touch screens and when reduced motion is requested.
    var live = function () { return finePointer.matches && !reduce.matches; };

    function build() {
      dpr = Math.min(window.devicePixelRatio || 1, FIELD.DPR);
      w = host.clientWidth;
      h = host.clientHeight;
      canvas.width = mask.width = Math.round(w * dpr);
      canvas.height = mask.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Seeded, so the layout is the same on every visit and resize.
      var seed = 7;
      var rand = function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

      var gap = FIELD.MIN_GAP, cols, rows;
      for (;;) {
        cols = Math.ceil(w / gap) + 1;
        rows = Math.ceil(h / gap) + 1;
        if (cols * rows <= FIELD.MAX_NODES) break;
        gap += 4;
      }
      nodes = []; edges = [];
      for (var r = 0; r < rows; r++) {
        for (var c = 0; c < cols; c++) {
          var n = {
            bx: c * gap + (rand() - 0.5) * gap * 0.55,
            by: r * gap + (rand() - 0.5) * gap * 0.55,
            phase: rand() * Math.PI * 2,
            size: rand() > 0.86 ? 3 : 1.8,
            x: 0, y: 0, ox: 0, oy: 0, heat: 0
          };
          nodes.push(n);
          if (c && rand() > 0.45) edges.push({ a: nodes[nodes.length - 2], b: n, across: true });
          if (r && rand() > 0.58) edges.push({ a: nodes[(r - 1) * cols + c], b: n, across: false });
        }
      }
      buildMask();
    }

    // Built once per layout: what to erase so the network stays off the text.
    function buildMask() {
      var m = mask.getContext("2d");
      m.setTransform(1, 0, 0, 1, 0, 0);
      m.clearRect(0, 0, mask.width, mask.height);
      m.setTransform(dpr, 0, 0, dpr, 0, 0);

      if (w >= 900) {
        var side = m.createLinearGradient(w * 0.2, 0, w * 0.75, 0);
        side.addColorStop(0, "rgba(0,0,0," + FIELD.LEFT_FADE + ")");
        side.addColorStop(1, "rgba(0,0,0,0)");
        m.fillStyle = side;
        m.fillRect(0, 0, w, h);
      }

      // Draw each box far off canvas and keep only its blurred shadow.
      var OFF = 10000;
      var grow = FIELD.CLEAR + FIELD.FEATHER / 2;
      m.fillStyle = m.shadowColor = "#000";
      m.shadowBlur = FIELD.FEATHER * dpr;
      m.shadowOffsetX = OFF * dpr;
      var origin = canvas.getBoundingClientRect();
      var reach = FIELD.CLEAR + FIELD.FEATHER;
      keepout = [];
      $$(".eyebrow, h1, p, .btn", host).forEach(function (el) {
        var boxes;
        if (el.classList.contains("btn")) {
          boxes = [el.getBoundingClientRect()];
        } else {
          var range = document.createRange();
          range.selectNodeContents(el);
          boxes = Array.prototype.slice.call(range.getClientRects());
        }
        boxes.forEach(function (b) {
          keepout.push({
            left: b.left - origin.left - reach, right: b.right - origin.left + reach,
            top: b.top - origin.top - reach, bottom: b.bottom - origin.top + reach
          });
          m.fillRect(b.left - origin.left - grow - OFF, b.top - origin.top - grow, b.width + grow * 2, b.height + grow * 2);
        });
      });
      m.shadowColor = "transparent";
      plotRoutes();
    }

    // Distance from a point to the nearest text zone (0 inside one).
    function room(x, y) {
      return keepout.reduce(function (best, k) {
        var dx = Math.max(k.left - x, 0, x - k.right);
        var dy = Math.max(k.top - y, 0, y - k.bottom);
        return Math.min(best, Math.sqrt(dx * dx + dy * dy));
      }, Infinity);
    }
    // Furthest a line can shift from drift and pointer pull, plus the dot itself.
    var SAFE = FIELD.DRIFT + FIELD.PULL + FIELD.PULSE_SIZE;
    var depth = function (n) { return Math.min(n.bx, w - n.bx, n.by, h - n.by); };

    // Travelling dots only use lines that stay wholly outside the text zones.
    function plotRoutes() {
      nodes.forEach(function (n) { n.links = []; });
      edges.forEach(function (e) {
        var p = corners(e.a.bx, e.a.by, e.b.bx, e.b.by, e.across);
        for (var i = 0; i <= 30; i++) {
          var q = along(p, i / 30);
          if (room(q[0], q[1]) <= SAFE) return;
        }
        e.a.links.push({ edge: e, to: e.b });
        e.b.links.push({ edge: e, to: e.a });
      });
      // They enter from the outer ring of the canvas.
      starts = nodes.filter(function (n) { return n.links.length && depth(n) < FIELD.MIN_GAP; });
      resetPulses();
    }
    function resetPulses() {
      pulses = [];
      for (var i = 0; i < FIELD.PULSE_COUNT; i++) pulses.push({ path: null, t: 0, lit: -1, wait: i * 0.75 });
      nodes.forEach(function (n) { n.flash = 0; });
    }
    function pick(list) { return list[Math.floor(Math.random() * list.length)]; }
    // A short walk from the edge, heading inward where it can.
    function newPath() {
      if (!starts.length) return null;
      var node = pick(starts), seen = [node], path = [];
      var deeper = function (l) { return depth(l.to) > depth(node); };
      var fresh = function (l) { return seen.indexOf(l.to) === -1; };
      while (path.length < FIELD.PULSE_LINES) {
        var options = node.links.filter(fresh);
        if (!options.length) break;
        var link = pick(options.filter(deeper).length ? options.filter(deeper) : options);
        path.push(link);
        node = link.to;
        seen.push(node);
      }
      return path;
    }

    function drawPulses(dt) {
      pulses.forEach(function (p) {
        if (!p.path) {
          p.wait -= dt;
          if (p.wait > 0) return;
          p.path = newPath();
          p.t = 0;
          p.lit = -1;
          if (!p.path) { p.wait = 2; return; }
        }
        p.t += dt / FIELD.PULSE_SECONDS;
        var length = p.path.length;
        if (p.t >= length) { p.path = null; p.wait = 1 + Math.random() * 3; return; }

        var link = p.path[Math.floor(p.t)];
        var e = link.edge;
        var share = p.t % 1;
        var q = along(corners(e.a.x, e.a.y, e.b.x, e.b.y, e.across), link.to === e.b ? share : 1 - share);
        var strength = Math.min(1, p.t / FIELD.PULSE_FADE, (length - p.t) / FIELD.PULSE_FADE);
        var alpha = FIELD.PULSE_OPACITY * strength * Math.min(1, room(q[0], q[1]) / SAFE);

        // Entering a new line means a node has just been passed: light it.
        var index = Math.floor(p.t);
        if (index !== p.lit) {
          p.lit = index;
          var passed = link.to === e.b ? e.a : e.b;
          passed.flash = 1;
          passed.level = strength;
        }
        ctx.beginPath();
        ctx.arc(q[0], q[1], FIELD.PULSE_SIZE, 0, 6.2832);
        ctx.fillStyle = "rgba(" + FIELD.LEAF + "," + alpha.toFixed(3) + ")";
        ctx.fill();
      });

      // Lit nodes fade back to normal.
      nodes.forEach(function (n) {
        if (!(n.flash > 0)) return;
        var alpha = FIELD.FLASH_OPACITY * n.level * n.flash * Math.min(1, room(n.x, n.y) / SAFE);
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.size + FIELD.FLASH_GROW, 0, 6.2832);
        ctx.fillStyle = "rgba(" + FIELD.LEAF + "," + alpha.toFixed(3) + ")";
        ctx.fill();
        n.flash -= dt / FIELD.FLASH_SECONDS;
      });
    }

    // Blend from navy tint to leaf as the pointer gets closer.
    function paint(heat, rest, near) {
      var c = FIELD.TINT.map(function (v, i) { return Math.round(v + (FIELD.LEAF[i] - v) * heat); });
      return "rgba(" + c + "," + (rest + (near - rest) * heat).toFixed(3) + ")";
    }
    // Right-angled connector, like a process diagram.
    function corners(x1, y1, x2, y2, across) {
      var mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
      return across ? [x1, y1, mx, y1, mx, y2, x2, y2] : [x1, y1, x1, my, x2, my, x2, y2];
    }
    // The point a given share of the way along a connector.
    function along(p, share) {
      var lengths = [0, 2, 4].map(function (i) { return Math.abs(p[i + 2] - p[i]) + Math.abs(p[i + 3] - p[i + 1]); });
      var d = share * (lengths[0] + lengths[1] + lengths[2]);
      var s = 0;
      while (s < 2 && d > lengths[s]) d -= lengths[s++];
      var k = lengths[s] ? d / lengths[s] : 0;
      var i = s * 2;
      return [p[i] + (p[i + 2] - p[i]) * k, p[i + 1] + (p[i + 3] - p[i + 1]) * k];
    }
    function trace(e) {
      var p = corners(e.a.x, e.a.y, e.b.x, e.b.y, e.across);
      ctx.moveTo(p[0], p[1]);
      ctx.lineTo(p[2], p[3]);
      ctx.lineTo(p[4], p[5]);
      ctx.lineTo(p[6], p[7]);
    }
    function dot(n) {
      ctx.moveTo(n.x + n.size, n.y);
      ctx.arc(n.x, n.y, n.size, 0, 6.2832);
    }

    function draw(dt) {
      nodes.forEach(function (n) {
        var x = n.bx + Math.sin(clock * FIELD.DRIFT_SPEED + n.phase) * FIELD.DRIFT;
        var y = n.by + Math.cos(clock * FIELD.DRIFT_SPEED + n.phase) * FIELD.DRIFT;
        var heat = 0, ox = 0, oy = 0;
        if (pointer) {
          var dx = pointer.x - x, dy = pointer.y - y;
          var dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < FIELD.RADIUS && dist > 0) {
            heat = 1 - dist / FIELD.RADIUS;
            var pull = Math.min(FIELD.PULL * heat, dist);
            ox = (dx / dist) * pull;
            oy = (dy / dist) * pull;
          }
        }
        n.heat += (heat - n.heat) * FIELD.EASE;
        n.ox += (ox - n.ox) * FIELD.EASE;
        n.oy += (oy - n.oy) * FIELD.EASE;
        n.x = x + n.ox;
        n.y = y + n.oy;
      });

      ctx.clearRect(0, 0, w, h);
      ctx.lineWidth = 1;

      // Everything at rest goes in one stroke and one fill.
      var warm = [];
      ctx.beginPath();
      edges.forEach(function (e) {
        var heat = Math.max(e.a.heat, e.b.heat);
        if (heat > 0.02) warm.push([e, heat]);
        else trace(e);
      });
      ctx.strokeStyle = paint(0, FIELD.LINE, FIELD.LEAF_LINE);
      ctx.stroke();
      warm.forEach(function (pair) {
        ctx.beginPath();
        trace(pair[0]);
        ctx.strokeStyle = paint(pair[1], FIELD.LINE, FIELD.LEAF_LINE);
        ctx.stroke();
      });

      ctx.beginPath();
      nodes.forEach(function (n) { if (n.heat <= 0.02) dot(n); });
      ctx.fillStyle = paint(0, FIELD.DOT, FIELD.LEAF_DOT);
      ctx.fill();
      nodes.forEach(function (n) {
        if (n.heat <= 0.02) return;
        ctx.beginPath();
        dot(n);
        ctx.fillStyle = paint(n.heat, FIELD.DOT, FIELD.LEAF_DOT);
        ctx.fill();
      });

      // No travelling dots in the static version.
      if (live()) drawPulses(dt || 0);

      ctx.globalCompositeOperation = "destination-out";
      ctx.drawImage(mask, 0, 0, w, h);
      ctx.globalCompositeOperation = "source-over";
    }

    function frame(time) {
      raf = requestAnimationFrame(frame);
      var elapsed = time - last;
      if (elapsed < 1000 / FIELD.FPS - 1.5) return;
      var step = Math.min(elapsed, 100);
      clock += step;
      last = time;
      draw(step / 1000);
    }
    // Runs only while on screen, in a visible tab, and allowed to move.
    function sync() {
      var run = visible && !document.hidden && live();
      if (run && !raf) raf = requestAnimationFrame(frame);
      if (!run && raf) { cancelAnimationFrame(raf); raf = 0; }
    }
    function still() {
      pointer = null;
      nodes.forEach(function (n) { n.heat = n.ox = n.oy = 0; });
      resetPulses();
      draw();
    }
    function modeChanged() {
      still();
      sync();
    }

    build();
    draw();
    canvas.classList.add("is-ready");

    host.addEventListener("pointermove", function (e) {
      if (e.pointerType !== "mouse" || !live()) return;
      var r = canvas.getBoundingClientRect();
      pointer = { x: e.clientX - r.left, y: e.clientY - r.top };
    });
    host.addEventListener("pointerleave", function () { pointer = null; });

    var resizeTimer = 0;
    window.addEventListener("resize", function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () {
        // Mobile browser bars resize the viewport on scroll; ignore small changes.
        if (host.clientWidth === w && Math.abs(host.clientHeight - h) < 120) buildMask();
        else build();
        draw();
      }, 150);
    });
    if (document.fonts) document.fonts.ready.then(function () { buildMask(); draw(); });

    // The text slides into place on load; measure the zones again once it has landed.
    var settleTimer = 0;
    host.addEventListener("animationend", function () {
      clearTimeout(settleTimer);
      settleTimer = setTimeout(function () { buildMask(); draw(); }, 100);
    });
    if (observe) {
      new IntersectionObserver(function (entries) { visible = entries[0].isIntersecting; sync(); }).observe(canvas);
    }
    document.addEventListener("visibilitychange", sync);
    reduce.addEventListener("change", modeChanged);
    finePointer.addEventListener("change", modeChanged);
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
