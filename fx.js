/* Effects for every page, styled in fx.css. Nothing here carries content:
   when this file does not run, or the visitor asks for less motion, the
   page is the same, only still. */
(function () {
    var root = document.documentElement;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    var fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
    var watch = "IntersectionObserver" in window;
    root.classList.add("fx");

    function css(name) {
        return getComputedStyle(root).getPropertyValue(name).trim();
    }

    /* ---------- name and sign-off ---------- */

    /* Letters become spans so each can move on its own; the element keeps
       the words for screen readers. --t runs 0 to 1 along the line. */
    function letters(el) {
        var text = el.textContent.trim();
        var chars = Array.from(text);
        el.setAttribute("aria-label", text);
        el.textContent = "";
        chars.forEach(function (c, n) {
            var s = document.createElement("span");
            s.className = "ch";
            s.setAttribute("aria-hidden", "true");
            s.style.setProperty("--n", n);
            s.style.setProperty("--t", (n / Math.max(1, chars.length - 1)).toFixed(3));
            s.textContent = c;
            el.appendChild(s);
        });
        return chars.length;
    }

    var name = document.querySelector(".hero .name");
    if (name) letters(name);

    /* The sign-off writes itself in when the footer comes into view. */
    var motto = document.querySelector(".motto");
    if (motto) {
        motto.style.setProperty("--len", letters(motto.querySelector(".motto-text")));
        if (watch) {
            var reach = new IntersectionObserver(
                function (entries) {
                    if (!entries[0].isIntersecting) return;
                    motto.classList.add("in");
                    reach.disconnect();
                },
                { rootMargin: "0px 0px -8% 0px" }
            );
            reach.observe(motto);
        } else {
            motto.classList.add("in");
        }
    }

    /* ---------- numbers count up ---------- */

    function parse(s) {
        var m = /^\s*([\d,]*\.?\d+)(.*)$/.exec(s);
        if (!m) return null;
        var v = parseFloat(m[1].replace(/,/g, ""));
        return { v: v, dec: (m[1].split(".")[1] || "").length, comma: v >= 1000, suffix: m[2] };
    }

    function format(p, v) {
        return (
            v.toLocaleString("en-US", {
                minimumFractionDigits: p.dec,
                maximumFractionDigits: p.dec,
                useGrouping: p.comma,
            }) + p.suffix
        );
    }

    function count(el, from, delay) {
        var p = parse(el.textContent);
        if (!p) return;
        var start = null;
        var dur = 1500;
        cancelAnimationFrame(el._fxFrame);
        function step(t) {
            if (start === null) start = t + (delay || 0);
            var k = Math.max(0, Math.min(1, (t - start) / dur));
            var e = 1 - Math.pow(2, -10 * k);
            el._fxShown = from + (p.v - from) * (k === 1 ? 1 : e);
            el._fxLast = format(p, el._fxShown);
            el.textContent = el._fxLast;
            if (k < 1) el._fxFrame = requestAnimationFrame(step);
        }
        el._fxFrame = requestAnimationFrame(step);
    }

    /* home.js swaps in live numbers later; those count on from where the
       tile is, not from zero. */
    document.querySelectorAll(".stat-n").forEach(function (el) {
        el._fxShown = 0;
        count(el, 0, 350);
        new MutationObserver(function () {
            if (el.textContent === el._fxLast) return;
            count(el, el._fxShown || 0, 0);
        }).observe(el, { childList: true, characterData: true, subtree: true });
    });

    /* ---------- sections arrive on scroll ---------- */

    var ITEMS = ".rows > *, .projects > *, .posts > *, .gb-list > *";

    function stagger(sec) {
        Array.prototype.forEach.call(sec.children, function (c, k) {
            c.style.setProperty("--k", k);
        });
        sec.querySelectorAll(ITEMS).forEach(function (c, k) {
            c.style.setProperty("--k", Math.min(k + 1, 8));
        });
    }

    var secs = document.querySelectorAll(".sec:not(.rise)");
    if (watch) {
        var seen = new IntersectionObserver(
            function (entries) {
                entries.forEach(function (en) {
                    if (!en.isIntersecting) return;
                    stagger(en.target);
                    en.target.classList.add("in");
                    seen.unobserve(en.target);
                });
            },
            { rootMargin: "0px 0px -10% 0px" }
        );
        secs.forEach(function (s) {
            seen.observe(s);
        });
    } else {
        secs.forEach(function (s) {
            s.classList.add("in");
        });
    }

    /* In a post, each block below the first screen lifts in as it arrives. */
    var prose = document.querySelector(".prose");
    if (prose && watch) {
        var later = new IntersectionObserver(
            function (entries) {
                entries.forEach(function (en) {
                    if (!en.isIntersecting) return;
                    en.target.classList.remove("fx-wait");
                    en.target.classList.add("fx-seen");
                    later.unobserve(en.target);
                });
            },
            { rootMargin: "0px 0px -6% 0px" }
        );
        Array.prototype.forEach.call(prose.children, function (c) {
            if (c.getBoundingClientRect().top < innerHeight) return;
            c.classList.add("fx-wait");
            later.observe(c);
        });
    }

    /* ---------- sparks when the email is copied ---------- */

    document.addEventListener("click", function (e) {
        var btn = e.target.closest && e.target.closest("[data-copy]");
        if (!btn || !btn.animate) return;
        var r = btn.getBoundingClientRect();
        var layer = document.createElement("div");
        layer.className = "fx-sparks";
        layer.setAttribute("aria-hidden", "true");
        document.body.appendChild(layer);
        var colors = [css("--accent"), css("--live"), css("--fg")];
        for (var i = 0; i < 22; i++) {
            var s = document.createElement("span");
            s.className = "fx-spark";
            s.style.left = r.left + r.width / 2 + "px";
            s.style.top = r.top + r.height / 2 + "px";
            s.style.setProperty("--c", colors[i % colors.length]);
            layer.appendChild(s);
            var a = (i / 22) * Math.PI * 2 + Math.random() * 0.4;
            var d = 40 + Math.random() * 60;
            s.animate(
                [
                    { transform: "translate(0, 0) rotate(0deg) scale(1)", opacity: 1 },
                    {
                        transform:
                            "translate(" + Math.cos(a) * d + "px, " + (Math.sin(a) * d + 24) + "px) rotate(" +
                            (Math.random() * 360 - 180) + "deg) scale(0)",
                        opacity: 0,
                    },
                ],
                { duration: 650 + Math.random() * 450, easing: "cubic-bezier(0.2, 0.7, 0.2, 1)", fill: "forwards" }
            );
        }
        setTimeout(function () {
            layer.remove();
        }, 1300);
    });

    /* ---------- contribution graph ripple ---------- */

    function cellsOf(svg) {
        if (!svg._fxCells) {
            svg._fxCells = Array.prototype.map.call(svg.querySelectorAll("rect"), function (r) {
                return { el: r, x: +r.getAttribute("x") + 5, y: +r.getAttribute("y") + 5, h: 0 };
            });
        }
        return svg._fxCells;
    }

    function toSvg(svg, x, y) {
        var m = svg.getScreenCTM();
        if (!m) return null;
        return new DOMPoint(x, y).matrixTransform(m.inverse());
    }

    document.addEventListener("click", function (e) {
        var svg = e.target.closest && e.target.closest(".gh-cal");
        if (!svg) return;
        var pt = toSvg(svg, e.clientX, e.clientY);
        if (!pt) return;
        cellsOf(svg).forEach(function (c) {
            var d = Math.hypot(c.x - pt.x, c.y - pt.y);
            c.el.animate(
                [
                    { transform: "scale(1)", filter: "brightness(1)" },
                    { transform: "scale(1.7)", filter: "brightness(2.2)", offset: 0.35 },
                    { transform: "scale(1)", filter: "brightness(1)" },
                ],
                { duration: 650, delay: d * 2.4, easing: "ease-out" }
            );
        });
    });

    /* ---------- moving between pages ---------- */

    /* The post's name on the home page becomes the title on the next page. */
    addEventListener("pageswap", function (e) {
        if (!e.viewTransition || !e.activation || !e.activation.entry) return;
        var to = new URL(e.activation.entry.url).pathname;
        document.querySelectorAll("a.post-row").forEach(function (a) {
            var n = a.querySelector(".post-name");
            if (n && new URL(a.href).pathname === to && n.getClientRects().length === 1) {
                n.style.viewTransitionName = "post-title";
            }
        });
    });
    addEventListener("pageshow", function () {
        document.querySelectorAll(".post-name").forEach(function (n) {
            n.style.viewTransitionName = "";
        });
    });

    if (!fine) return;

    /* ---------- pointer: card rim, tilt and magnetic buttons ---------- */

    var CARD = ".stat, .proj, .gb-wall-note, .gb-cta";
    var MAGNET = ".chip, .icon-link";
    var lit = null;
    var pull = null;
    var hot = [];
    var last = null;
    var frame = 0;

    function unlight(card) {
        card.classList.remove("fx-lit");
        card.style.removeProperty("--rx");
        card.style.removeProperty("--ry");
    }

    function release(el) {
        el.style.removeProperty("--tx");
        el.style.removeProperty("--ty");
    }

    function cool() {
        hot.forEach(function (c) {
            c.h = 0;
            c.el.style.removeProperty("--h");
        });
        hot = [];
    }

    function tick() {
        frame = 0;
        var e = last;
        var t = e.target;

        var card = t.closest && t.closest(CARD);
        if (card !== lit) {
            if (lit) unlight(lit);
            lit = card;
            if (card) {
                if (!card.querySelector(":scope > .fx-rim")) {
                    var rim = document.createElement("span");
                    rim.className = "fx-rim";
                    rim.setAttribute("aria-hidden", "true");
                    card.appendChild(rim);
                }
                card.classList.add("fx-lit");
            }
        }
        if (card) {
            var r = card.getBoundingClientRect();
            var px = (e.clientX - r.left) / r.width;
            var py = (e.clientY - r.top) / r.height;
            card.style.setProperty("--mx", (px * 100).toFixed(1) + "%");
            card.style.setProperty("--my", (py * 100).toFixed(1) + "%");
            var tilt = Math.min(10, 1500 / r.width);
            card.style.setProperty("--rx", ((0.5 - py) * tilt).toFixed(2) + "deg");
            card.style.setProperty("--ry", ((px - 0.5) * tilt).toFixed(2) + "deg");
        }

        var mag = t.closest && t.closest(MAGNET);
        if (mag !== pull) {
            if (pull) release(pull);
            pull = mag;
        }
        if (mag) {
            var b = mag.getBoundingClientRect();
            var dx = e.clientX - (b.left + b.width / 2);
            var dy = e.clientY - (b.top + b.height / 2);
            mag.style.setProperty("--tx", Math.max(-6, Math.min(6, dx * 0.3)).toFixed(1) + "px");
            mag.style.setProperty("--ty", Math.max(-5, Math.min(5, dy * 0.35)).toFixed(1) + "px");
        }

        var svg = t.closest && t.closest(".gh-cal");
        if (!svg) {
            if (hot.length) cool();
        } else {
            var pt = toSvg(svg, e.clientX, e.clientY);
            if (pt) {
                var next = [];
                cellsOf(svg).forEach(function (c) {
                    var h = Math.max(0, 1 - Math.hypot(c.x - pt.x, c.y - pt.y) / 42);
                    if (h > 0) next.push(c);
                    if (Math.abs(h - c.h) > 0.02) {
                        c.h = h;
                        if (h > 0) c.el.style.setProperty("--h", h.toFixed(2));
                        else c.el.style.removeProperty("--h");
                    }
                });
                hot = next;
            }
        }
    }

    document.addEventListener(
        "pointermove",
        function (e) {
            if (e.pointerType !== "mouse") return;
            last = e;
            if (!frame) frame = requestAnimationFrame(tick);
        },
        { passive: true }
    );

    root.addEventListener("mouseleave", function () {
        if (lit) unlight(lit);
        if (pull) release(pull);
        cool();
        lit = pull = null;
    });
})();
