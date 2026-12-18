/* Shared behaviour for every page: theme switch, click-to-copy, the
   local clock, pointer previews and the video lightbox. */
(function () {
    var root = document.documentElement;
    var still = matchMedia("(prefers-reduced-motion: reduce)").matches;

    /* ---------- theme ---------- */

    /* Dark unless the visitor has picked light. */
    function current() {
        return root.getAttribute("data-theme") === "light" ? "light" : "dark";
    }

    function apply(next) {
        root.setAttribute("data-theme", next);
        try {
            localStorage.setItem("theme", next);
        } catch (e) {}
    }

    /* The new theme opens out as a circle from the button that asked for it. */
    document.querySelectorAll(".theme-toggle").forEach(function (btn) {
        btn.addEventListener("click", function () {
            var next = current() === "dark" ? "light" : "dark";
            if (!document.startViewTransition || still) return apply(next);
            var box = btn.getBoundingClientRect();
            var x = box.left + box.width / 2;
            var y = box.top + box.height / 2;
            var r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
            document
                .startViewTransition(function () {
                    apply(next);
                })
                .ready.then(function () {
                    root.animate(
                        { clipPath: ["circle(0 at " + x + "px " + y + "px)", "circle(" + r + "px at " + x + "px " + y + "px)"] },
                        { duration: 550, easing: "cubic-bezier(0.2, 0.7, 0.2, 1)", pseudoElement: "::view-transition-new(root)" }
                    );
                });
        });
    });

    /* ---------- nav highlight ---------- */

    /* The dock's highlight slides under the link for the section in view.
       On other pages it rests on the current page's link. */
    var dock = document.querySelector(".dock");
    var glider = dock && dock.querySelector(".dock-glider");
    if (glider) {
        var links = Array.prototype.filter.call(dock.querySelectorAll('a[href^="#"]'), function (a) {
            return document.getElementById(a.getAttribute("href").slice(1));
        });
        var shown = null;
        var pending = 0;
        var move = function (hit) {
            if (hit && getComputedStyle(hit).display === "none") hit = null;
            if (hit === shown) return;
            if (shown) shown.classList.remove("is-active");
            shown = hit;
            if (!hit) return glider.classList.remove("on");
            hit.classList.add("is-active");
            /* The first placement jumps; later ones slide. */
            var fresh = !glider.classList.contains("on");
            if (fresh) glider.style.transition = "none";
            glider.style.width = hit.offsetWidth + "px";
            glider.style.transform = "translateX(" + hit.offsetLeft + "px)";
            if (fresh) {
                void glider.offsetWidth;
                glider.style.transition = "";
            }
            glider.classList.add("on");
        };
        var place = function () {
            pending = 0;
            var line = innerHeight * 0.35;
            var hit = null;
            links.forEach(function (a) {
                var sec = document.getElementById(a.getAttribute("href").slice(1));
                if (sec.getBoundingClientRect().top <= line) hit = a;
            });
            if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4 && links.length) hit = links[links.length - 1];
            move(hit);
        };
        if (links.length) {
            addEventListener("scroll", function () {
                if (!pending) pending = requestAnimationFrame(place);
            }, { passive: true });
            addEventListener("resize", function () {
                shown = null;
                place();
            });
            place();
        } else {
            move(dock.querySelector('[aria-current="page"]'));
        }
    }

    /* ---------- project videos ---------- */

    /* A project's clip plays while the pointer is over its card. */
    if (!still && matchMedia("(hover: hover) and (pointer: fine)").matches) {
        document.querySelectorAll("video[data-hover-play]").forEach(function (v) {
            var card = v.closest(".proj") || v;
            card.addEventListener("pointerenter", function () {
                var p = v.play();
                if (p && p.catch) p.catch(function () {});
            });
            card.addEventListener("pointerleave", function () {
                v.pause();
            });
        });
    }

    /* ---------- back to top ---------- */

    /* A round button that appears once the page has scrolled a screen. */
    var up = document.createElement("button");
    up.type = "button";
    up.className = "to-top";
    up.setAttribute("aria-label", "Back to top");
    up.innerHTML = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 13V3M3.5 7.5 8 3l4.5 4.5" /></svg>';
    up.tabIndex = -1;
    up.addEventListener("click", function () {
        scrollTo({ top: 0, behavior: still ? "auto" : "smooth" });
    });
    document.body.appendChild(up);
    var upQueued = 0;
    function placeUp() {
        upQueued = 0;
        var on = scrollY > innerHeight;
        up.classList.toggle("on", on);
        up.tabIndex = on ? 0 : -1;
    }
    addEventListener("scroll", function () {
        if (!upQueued) upQueued = requestAnimationFrame(placeUp);
    }, { passive: true });
    placeUp();

    /* ---------- copy ---------- */

    /* Copying never opens a mail app. The async clipboard is tried first;
       where a browser blocks it (an embedded frame, an older browser), a
       hidden textarea and execCommand do the copy instead. */
    function legacyCopy(text) {
        var ta = document.createElement("textarea");
        ta.value = text;
        ta.setAttribute("readonly", "");
        ta.style.cssText = "position:fixed;top:0;left:0;opacity:0;pointer-events:none";
        document.body.appendChild(ta);
        ta.select();
        var ok = false;
        try {
            ok = document.execCommand("copy");
        } catch (e) {}
        ta.remove();
        return ok;
    }

    function copyText(text) {
        if (navigator.clipboard && window.isSecureContext) {
            return navigator.clipboard.writeText(text).catch(function () {
                if (!legacyCopy(text)) throw new Error("copy failed");
            });
        }
        return legacyCopy(text) ? Promise.resolve() : Promise.reject(new Error("copy failed"));
    }

    function flash(el, label, msg, rest) {
        clearTimeout(el._copyTimer);
        label.textContent = msg;
        el.setAttribute("data-copied", "");
        el._copyTimer = setTimeout(function () {
            label.textContent = rest;
            el.removeAttribute("data-copied");
        }, 1600);
    }

    document.querySelectorAll("[data-copy]").forEach(function (el) {
        var label = el.querySelector(".label-copy") || el;
        var rest = label.textContent;
        el.addEventListener("click", function (e) {
            e.preventDefault();
            copyText(el.getAttribute("data-copy")).then(
                function () {
                    flash(el, label, "Copied", rest);
                },
                function () {
                    /* Last resort: show the address so it can be copied by hand. */
                    flash(el, label, el.getAttribute("data-copy"), rest);
                }
            );
        });
    });

    /* The blog posts mark the address up as "name [at] gmail [dot] com". */
    document.querySelectorAll(".email-copy").forEach(function (el) {
        var rest = el.textContent;
        el.setAttribute("title", "Click to copy");
        function go() {
            copyText(el.getAttribute("data-email")).then(function () {
                flash(el, el, "copied to clipboard", rest);
            });
        }
        el.addEventListener("click", go);
        el.addEventListener("keydown", function (e) {
            if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                go();
            }
        });
    });

    /* ---------- clock ---------- */

    var clock = document.querySelector("[data-clock]");
    if (clock && window.Intl) {
        var fmt = new Intl.DateTimeFormat("en-GB", {
            timeZone: "Asia/Kolkata",
            hour: "2-digit",
            minute: "2-digit",
        });
        var tick = function () {
            clock.textContent = "Kolkata " + fmt.format(new Date()) + " IST";
        };
        tick();
        setInterval(tick, 15000);
    }

    /* ---------- pointer preview ---------- */

    /* One floating card for the page. It trails the pointer with a little
       lag, which reads as weight rather than delay. */
    var rows = document.querySelectorAll("[data-peek]");
    if (rows.length && matchMedia("(hover: hover) and (pointer: fine)").matches) {
        var peek = document.createElement("div");
        peek.className = "peek";
        peek.setAttribute("aria-hidden", "true");
        document.body.appendChild(peek);

        var tx = 0, ty = 0, px = 0, py = 0, raf = 0, active = null;

        function frame() {
            px += (tx - px) * (still ? 1 : 0.18);
            py += (ty - py) * (still ? 1 : 0.18);
            peek.style.transform = "translate3d(" + px + "px," + py + "px,0)";
            if (Math.abs(tx - px) > 0.3 || Math.abs(ty - py) > 0.3) raf = requestAnimationFrame(frame);
            else raf = 0;
        }

        function aim(e) {
            var w = peek.offsetWidth, h = peek.offsetHeight;
            tx = e.clientX + 28;
            ty = e.clientY - h / 2;
            if (tx + w > innerWidth - 16) tx = e.clientX - w - 28;
            ty = Math.max(16, Math.min(ty, innerHeight - h - 16));
            if (!raf) raf = requestAnimationFrame(frame);
        }

        function fill(row) {
            var src = row.getAttribute("data-peek");
            peek.className = "peek" + (row.getAttribute("data-peek-fit") === "contain" ? " contain" : "") + (row.hasAttribute("data-peek-tall") ? " tall" : "");
            if (/\.(mp4|webm)$/.test(src)) {
                peek.innerHTML = '<video muted loop playsinline autoplay preload="auto"></video>';
                var v = peek.firstChild;
                v.poster = row.getAttribute("data-peek-poster") || "";
                v.src = src;
                var p = v.play();
                if (p && p.catch) p.catch(function () {});
            } else {
                peek.innerHTML = '<img alt="" decoding="async" />';
                peek.firstChild.src = src;
            }
        }

        rows.forEach(function (row) {
            row.addEventListener("pointerenter", function (e) {
                if (e.pointerType !== "mouse") return;
                if (active !== row) fill(row);
                active = row;
                var first = !peek.classList.contains("on");
                aim(e);
                if (first) {
                    px = tx;
                    py = ty;
                    peek.style.transform = "translate3d(" + px + "px," + py + "px,0)";
                }
                peek.classList.add("on");
            });
            row.addEventListener("pointermove", aim);
            row.addEventListener("pointerleave", function () {
                peek.classList.remove("on");
                var v = peek.querySelector("video");
                if (v) v.pause();
            });
        });
    }

    /* ---------- video lightbox ---------- */

    document.querySelectorAll("[data-video]").forEach(function (link) {
        link.addEventListener("click", function (e) {
            e.preventDefault();
            var box = document.createElement("div");
            box.className = "lightbox";
            box.setAttribute("role", "dialog");
            box.setAttribute("aria-label", "Demo video");
            box.innerHTML = '<button type="button" aria-label="Close">&times;</button><video controls autoplay playsinline></video>';
            box.querySelector("video").src = link.getAttribute("data-video");
            function close() {
                box.remove();
                document.removeEventListener("keydown", onKey);
                link.focus();
            }
            function onKey(ev) {
                if (ev.key === "Escape") close();
            }
            box.addEventListener("click", function (ev) {
                if (ev.target === box) close();
            });
            box.querySelector("button").addEventListener("click", close);
            document.addEventListener("keydown", onKey);
            document.body.appendChild(box);
            box.querySelector("button").focus();
        });
    });
})();
