/* Open source: show the last good list immediately. On GitHub Pages,
   /api/prs is a build snapshot. Refresh older data directly from the
   public GitHub API, at most once an hour per browser. */
(function () {
    var summary = document.querySelector("[data-oss-summary]");
    var orgsEl = document.querySelector("[data-oss-orgs]");
    var prsEl = document.querySelector("[data-oss-prs]");
    var listEl = document.querySelector("[data-oss-list]");
    var countEl = document.querySelector("[data-oss-count]");
    if (!summary || !orgsEl || !listEl) return;

    var CACHE_KEY = "oss-prs-v1";
    var LATEST = 5;
    var CHIPS = 6;
    /* The owner chips start folded to the top few; "+N more" opens the
       whole list in place, split into organizations and individuals. */
    var open = false;
    var owners = [], byOwner = {}, types = {};

    /* Owners worth naming in the sentence, in the order they are named. */
    var NOTABLE = [
        ["python", "CPython"],
        ["rust-lang", "Rust"],
        ["zed-industries", "Zed"],
        ["ghostty-org", "Ghostty"],
        ["opencv", "OpenCV"],
        ["kubescape", "Kubescape"],
    ];

    function esc(s) {
        return String(s).replace(/[&<>"]/g, function (c) {
            return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
        });
    }

    function day(iso) {
        var d = new Date(iso);
        if (isNaN(d)) return "";
        return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    }

    /* "[3.13] gh-154711: Strip ..." reads as "Strip ...": the backport
       and issue prefixes are bookkeeping, not the change. */
    function clean(title) {
        return title.replace(/^(\[[^\]]*\]\s*)+/, "").replace(/^gh-\d+:\s*/i, "");
    }

    function list(names) {
        if (names.length < 2) return names.join("");
        return names.slice(0, -1).join(", ") + " and " + names[names.length - 1];
    }

    function chip(o) {
        return (
            '<a class="org" href="https://github.com/' + esc(o) + '">' +
            '<img src="https://github.com/' + esc(o) + '.png?size=40" alt="" loading="lazy" onerror="this.style.visibility=\'hidden\'" />' +
            "<span>" + esc(o) + '</span><span class="n">' + byOwner[o] + "</span></a>"
        );
    }

    function group(label, list) {
        if (!list.length) return "";
        return (
            '<div class="org-group">' +
            (label ? '<p class="org-label mono">' + label + " &middot; " + list.length + "</p>" : "") +
            '<div class="org-row">' + list.map(chip).join("") + "</div></div>"
        );
    }

    function renderOrgs(focus) {
        var rest = owners.length - CHIPS;
        if (rest <= 0) open = false;
        orgsEl.classList.toggle("is-open", open);
        if (!open) {
            orgsEl.innerHTML =
                owners.slice(0, CHIPS).map(chip).join("") +
                (rest > 0
                    ? '<button class="org more" type="button" aria-expanded="false" data-orgs-toggle>+' + rest + " more</button>"
                    : "");
        } else {
            /* GitHub's owner type is "Organization" or "User". The fallback
               feed does not carry it; then the list stays as one group
               rather than calling people organizations. */
            var known = owners.some(function (o) {
                return types[o];
            });
            var orgs = owners.filter(function (o) {
                return types[o] !== "User";
            });
            var people = owners.filter(function (o) {
                return types[o] === "User";
            });
            orgsEl.innerHTML =
                (known ? group("Organizations", orgs) + group("Individuals", people) : group("", owners)) +
                '<div class="org-foot"><button class="org more" type="button" aria-expanded="true" data-orgs-toggle>Show less</button></div>';
        }
        if (focus) orgsEl.querySelector("[data-orgs-toggle]").focus();
    }

    orgsEl.addEventListener("click", function (e) {
        if (!e.target.closest("[data-orgs-toggle]")) return;
        open = !open;
        renderOrgs(true);
    });

    function paint(prs) {
        var merged = prs.filter(function (p) {
            return p.state === "merged";
        });
        if (!merged.length) return;

        byOwner = {};
        types = {};
        var repos = {};
        merged.forEach(function (p) {
            byOwner[p.org] = (byOwner[p.org] || 0) + 1;
            if (p.ownerType) types[p.org] = p.ownerType;
            repos[p.nameWithOwner] = 1;
        });
        owners = Object.keys(byOwner).sort(function (a, b) {
            return byOwner[b] - byOwner[a] || a.localeCompare(b);
        });
        var named = NOTABLE.filter(function (n) {
            return byOwner[n[0]];
        })
            .slice(0, 4)
            .map(function (n) {
                return n[1];
            });

        summary.innerHTML =
            '<span class="num">' + merged.length + "</span> merged pull requests to " +
            '<span class="num">' + Object.keys(repos).length + "</span> repositories" +
            (named.length ? ", including " + esc(list(named)) + "." : ".");
        if (countEl) countEl.textContent = String(merged.length);
        var statEl = document.querySelector('[data-stat="prs"]');
        if (statEl) statEl.textContent = String(merged.length);

        renderOrgs();

        var latest = merged
            .slice()
            .sort(function (a, b) {
                return new Date(b.date) - new Date(a.date);
            })
            .slice(0, LATEST);
        /* Owner avatar, title, then the repo and the size of the change.
           The REST fallback carries no diff stats, so those are optional. */
        listEl.innerHTML = latest
            .map(function (p) {
                var diff = p.additions != null
                    ? '<span class="pr-add">+' + p.additions + '</span><span class="pr-del">\u2212' + (p.deletions || 0) + "</span>"
                    : "";
                return (
                    '<a class="pr" href="' + esc(p.url) + '" title="' + esc(p.title) + '">' +
                    '<img class="pr-avatar" src="https://github.com/' + esc(p.org) + '.png?size=56" alt="" loading="lazy" onerror="this.style.visibility=\'hidden\'" />' +
                    '<span class="pr-main"><span class="pr-title">' + esc(clean(p.title)) + "</span>" +
                    '<span class="pr-meta"><span class="pr-repo">' + esc(p.nameWithOwner) + "</span>" + diff + "</span></span>" +
                    '<span class="pr-when">' + esc(day(p.date)) + "</span></a>"
                );
            })
            .join("");
        prsEl.hidden = false;
    }

    var cachedRaw = null, cached = [], lastCheck = 0;
    try {
        cachedRaw = localStorage.getItem(CACHE_KEY);
        cached = JSON.parse(cachedRaw || "[]") || [];
        lastCheck = Number(localStorage.getItem(CACHE_KEY + "-checked")) || 0;
        if (cached.length) paint(cached);
    } catch (e) {}

    function show(prs, checked) {
        if (!prs || !prs.length) return;
        var raw = JSON.stringify(prs);
        try {
            localStorage.setItem(CACHE_KEY, raw);
            localStorage.setItem(CACHE_KEY + "-checked", String(checked));
        } catch (e) {}
        if (raw !== cachedRaw) paint(prs);
        cachedRaw = raw;
        cached = prs;
        lastCheck = checked;
    }

    fetch("/api/prs")
        .then(function (r) {
            if (!r.ok) throw new Error(r.status);
            return r.json();
        })
        .catch(function () { return {}; })
        .then(function (data) {
            // A live server response has no build timestamp.
            var checked = data.generatedAt || Date.now();
            if (data.prs && (!cached.length || checked >= lastCheck)) show(data.prs, checked);
            if (cached.length && Date.now() - lastCheck < 3600000) return;
            return import("./github-prs.js")
                .then(function (api) { return api.refreshPullRequests(cached, LATEST); })
                .then(function (prs) { show(prs, Date.now()); });
        })
        .catch(function () {
            /* The sentence and the GitHub link stay; nothing else to do. */
        });
})();

/* GitHub contribution graph: the last year of days, fetched live. Each day
   is a square with its own tooltip, and the year sweeps in column by column
   the first time the graph is on screen. */
(function () {
    var wrap = document.querySelector("[data-gh]");
    var box = wrap && wrap.querySelector("[data-gh-graph]");
    var totalEl = wrap && wrap.querySelector("[data-gh-total]");
    if (!box) return;

    var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

    fetch("https://github-contributions-api.jogruber.de/v4/ArneshBanerjee?y=last")
        .then(function (r) {
            if (!r.ok) throw new Error(r.status);
            return r.json();
        })
        .then(function (data) {
            var days = data.contributions;
            if (!days || !days.length) throw new Error("empty");
            var cell = 10, step = 13, top = 16, left = 26;
            /* pad so the first column starts on a Sunday */
            var first = new Date(days[0].date + "T00:00:00").getDay();
            var weeks = Math.ceil((days.length + first) / 7);
            var w = left + weeks * step - (step - cell);
            var h = 7 * step - (step - cell) + top;
            var svg = '<svg class="gh-cal" viewBox="0 0 ' + w + " " + h + '" role="img" aria-label="GitHub contributions in the last year">';
            ["Mon", "Wed", "Fri"].forEach(function (name, k) {
                svg += '<text x="0" y="' + ((2 * k + 1) * step + top + 8) + '" class="gh-day">' + name + "</text>";
            });
            var lastMonth = -1;
            for (var i = 0; i < days.length; i++) {
                var d = days[i];
                var pos = i + first;
                var col = Math.floor(pos / 7);
                var x = left + col * step;
                var y = (pos % 7) * step + top;
                var dt = new Date(d.date + "T00:00:00");
                var m = dt.getMonth();
                /* name each month over its first full week */
                if (m !== lastMonth) {
                    if (i > 0 && x < w - 30) {
                        svg += '<text x="' + (pos % 7 === 0 ? x : x + step) + '" y="9" class="gh-month">' + MONTHS[m] + "</text>";
                    }
                    lastMonth = m;
                }
                var label = (d.count === 1 ? "1 contribution" : d.count + " contributions") + " on " + MONTHS[m] + " " + dt.getDate() + ", " + dt.getFullYear();
                svg += '<rect x="' + x + '" y="' + y + '" width="' + cell + '" height="' + cell + '" rx="2" class="l' + d.level + '" style="--c:' + col + '" data-label="' + label + '"></rect>';
            }
            box.innerHTML = svg + "</svg>";
            if (totalEl && data.total && data.total.lastYear != null) {
                totalEl.textContent = data.total.lastYear.toLocaleString("en-US") + " in the last year";
                var statEl = document.querySelector('[data-stat="contrib"]');
                if (statEl) statEl.textContent = data.total.lastYear.toLocaleString("en-US");
            }
            wrap.hidden = false;
            /* On a narrow screen the graph scrolls; start at this week. */
            box.scrollLeft = box.scrollWidth;

            if ("IntersectionObserver" in window) {
                var seen = new IntersectionObserver(
                    function (entries) {
                        if (!entries[0].isIntersecting) return;
                        wrap.classList.add("shown");
                        seen.disconnect();
                    },
                    { threshold: 0.3 }
                );
                seen.observe(box);
            } else {
                wrap.classList.add("shown");
            }

            var tip = document.createElement("div");
            tip.className = "gh-tip";
            tip.setAttribute("aria-hidden", "true");
            document.body.appendChild(tip);
            var cal = box.querySelector("svg");
            cal.addEventListener("mouseover", function (e) {
                var label = e.target.getAttribute && e.target.getAttribute("data-label");
                if (!label) return;
                var r = e.target.getBoundingClientRect();
                tip.textContent = label;
                tip.style.left = Math.max(8 + tip.offsetWidth / 2, Math.min(r.left + r.width / 2, innerWidth - 8 - tip.offsetWidth / 2)) + "px";
                tip.style.top = r.top + "px";
                tip.classList.add("on");
            });
            cal.addEventListener("mouseleave", function () {
                tip.classList.remove("on");
            });
        })
        .catch(function () {
            /* No graph is better than a broken one; the section still has
               the pull requests. */
            wrap.hidden = true;
        });
})();

/* Visitor counter. count_site_visit() in Supabase stores a hash of the
   caller's IP and returns the number of distinct visitors, so a reload
   never raises the count (see SETUP.md). BASELINE is the estimate of
   visitors before the counter went live: about 1,670 from Vercel
   Analytics since Jul 20, plus about 980 from the github.io site
   (Mar 6 to Jul 19). */
(function () {
    var BASELINE = 2650;
    var wrap = document.querySelector("[data-visitors]");
    var num = wrap && wrap.querySelector("[data-visitors-n]");
    if (!num || !window.supabase) return;
    var client = window.supabase.createClient(
        "https://xluufzlkbswagaztkyor.supabase.co",
        "sb_publishable_PaB6It2CiVoRPDCzFmW3Xg_68xOleVH",
        /* This client never signs anyone in; the guestbook has its own. */
        { auth: { storageKey: "visitor-counter", persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } }
    );
    client.rpc("count_site_visit").then(function (res) {
        if (res.error || res.data == null) return;
        num.textContent = (BASELINE + res.data).toLocaleString("en-US");
        wrap.hidden = false;
    });
})();
