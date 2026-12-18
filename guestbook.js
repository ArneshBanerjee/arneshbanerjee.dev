/* Guestbook, backed by Supabase (GitHub / Google / Discord sign-in).

   Two views of the same table:
   - #gb-wall on the homepage: the latest few notes.
   - #guestbook-thread on guestbook.html: sign in, leave a note, read them
     all. */
(function () {
    "use strict";

    var SUPABASE_URL = "https://xluufzlkbswagaztkyor.supabase.co";
    var SUPABASE_ANON_KEY = "sb_publishable_PaB6It2CiVoRPDCzFmW3Xg_68xOleVH";

    /* Only this Supabase user (the site owner's GitHub login) sees delete
       controls. Enforced for real by an RLS policy in Supabase keyed to the
       same id. */
    var OWNER_ID = "3f2edf74-4f4b-4fe1-b62d-379d3bca2b0e";

    var PROVIDER_ICONS = {
        github:
            '<svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8z"/></svg>',
        google:
            '<svg viewBox="0 0 18 18" aria-hidden="true"><path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92a8.78 8.78 0 0 0 2.68-6.62z"/><path fill="#34A853" d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.91-2.26c-.8.54-1.84.86-3.05.86-2.34 0-4.33-1.58-5.04-3.71H.96v2.33A9 9 0 0 0 9 18z"/><path fill="#FBBC05" d="M3.96 10.71A5.41 5.41 0 0 1 3.68 9c0-.59.1-1.17.28-1.71V4.96H.96A9 9 0 0 0 0 9c0 1.45.35 2.82.96 4.04l3-2.33z"/><path fill="#EA4335" d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.58A9 9 0 0 0 9 0 9 9 0 0 0 .96 4.96l3 2.33C4.67 5.16 6.66 3.58 9 3.58z"/></svg>',
        discord:
            '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#5865F2" d="M20.317 4.37a19.79 19.79 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.058a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128c.126-.094.252-.192.372-.291a.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z"/></svg>',
    };

    function mount() {
        var wall = document.getElementById("gb-wall");
        var thread = document.getElementById("guestbook-thread");
        if (!wall && !thread) return;
        if (!window.supabase) return;
        var client = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
        if (wall) mountWall(client, wall);
        if (thread) mountPage(client);
    }

    function loadRows(client) {
        return client
            .from("guestbook")
            .select("id, user_id, name, avatar_url, message, created_at")
            .order("created_at", { ascending: false })
            .limit(100);
    }

    function plural(n, word) {
        return n + " " + word + (n === 1 ? "" : "s");
    }

    var rtf = window.Intl && Intl.RelativeTimeFormat
        ? new Intl.RelativeTimeFormat("en", { numeric: "auto" })
        : null;

    /* "3 weeks ago", falling back to a plain date. */
    function timeAgo(iso) {
        var then = new Date(iso);
        if (!rtf) return then.toLocaleDateString("en-US");
        var secs = (then - Date.now()) / 1000;
        var units = [
            ["year", 31536000],
            ["month", 2592000],
            ["week", 604800],
            ["day", 86400],
            ["hour", 3600],
            ["minute", 60],
        ];
        for (var i = 0; i < units.length; i++) {
            if (Math.abs(secs) >= units[i][1])
                return rtf.format(Math.round(secs / units[i][1]), units[i][0]);
        }
        return "just now";
    }

    function shortDate(iso) {
        return new Date(iso).toLocaleDateString("en-US", {
            year: "numeric",
            month: "short",
            day: "numeric",
        });
    }

    /* An avatar image with a monogram stand-in, so every face keeps its
       place with or without a picture (provider URLs expire). */
    function avatar(row, className) {
        var mono = document.createElement("span");
        mono.className = className + " gb-avatar-mono";
        mono.setAttribute("aria-hidden", "true");
        mono.textContent = (row.name || "?").trim().charAt(0).toUpperCase();
        if (!row.avatar_url) return mono;
        var img = document.createElement("img");
        img.className = className;
        img.src = row.avatar_url;
        img.alt = "";
        img.loading = "lazy";
        img.decoding = "async";
        img.draggable = false;
        img.onerror = function () {
            img.replaceWith(mono);
        };
        return img;
    }

    /* One note: the message in the serif, then who and when. The index
       staggers its entrance a beat behind the one before. */
    function wallNote(row, i) {
        var fig = document.createElement("figure");
        fig.className = "gb-wall-note";
        fig.style.setProperty("--i", i);
        var q = document.createElement("blockquote");
        q.textContent = row.message.trim();
        var cap = document.createElement("figcaption");
        cap.appendChild(avatar(row, "gb-wall-avatar"));
        var name = document.createElement("span");
        name.textContent = row.name;
        cap.appendChild(name);
        var when = document.createElement("time");
        when.dateTime = row.created_at;
        when.title = shortDate(row.created_at);
        when.textContent = timeAgo(row.created_at);
        cap.appendChild(when);
        fig.appendChild(q);
        fig.appendChild(cap);
        return fig;
    }

    /* ---------------------------------------------------------------------
       Homepage wall
       --------------------------------------------------------------------- */
    var WALL_SIZE = 5;

    function mountWall(client, wall) {
        var countEl = document.getElementById("gb-count");
        var allEl = document.getElementById("gb-all");
        /* The "Leave a note" tile always closes the wall. */
        var cta = document.getElementById("gb-cta");

        function status(text) {
            wall.innerHTML = "";
            var p = document.createElement("p");
            p.className = "gb-wall-status";
            p.textContent = text;
            wall.appendChild(p);
            if (cta) wall.appendChild(cta);
        }

        loadRows(client).then(function (res) {
            if (res.error) return status("Could not load the guestbook right now.");
            var rows = res.data || [];
            if (!rows.length) return status("No notes yet. Be the first.");

            countEl.textContent = String(rows.length);
            countEl.hidden = false;
            allEl.textContent = "Read all " + plural(rows.length, "note");

            wall.innerHTML = "";
            rows.slice(0, WALL_SIZE).forEach(function (row, i) {
                wall.appendChild(wallNote(row, i));
            });
            if (cta) wall.appendChild(cta);
        });
    }

    /* ---------------------------------------------------------------------
       guestbook.html
       --------------------------------------------------------------------- */
    function mountPage(client) {
        var authBox = document.getElementById("gb-auth");
        var form = document.getElementById("gb-form");
        var textarea = document.getElementById("gb-message");
        var entriesBox = document.getElementById("gb-entries");
        var totalEl = document.getElementById("gb-total");

        var currentUser = null;
        var lastRows = [];
        var entriesLoaded = false;

        function displayName(user) {
            var m = user.user_metadata || {};
            return (
                m.full_name ||
                m.name ||
                m.user_name ||
                m.preferred_username ||
                (user.email || "anonymous").split("@")[0]
            );
        }

        function renderAuth(user) {
            authBox.innerHTML = "";
            var text = document.createElement("p");
            text.className = "gb-signin-text";
            authBox.appendChild(text);

            if (user) {
                text.appendChild(
                    document.createTextNode("Signed in as " + displayName(user) + ".")
                );
                var out = document.createElement("button");
                out.type = "button";
                out.className = "gb-btn";
                out.textContent = "Sign out";
                out.addEventListener("click", function () {
                    client.auth.signOut();
                });
                authBox.appendChild(out);
                form.hidden = false;
                return;
            }

            form.hidden = true;
            text.textContent = "Sign in with GitHub, Google or Discord to leave a note.";

            /* The providers unfold from the Sign in button that asked for
               them, rather than appearing somewhere else on the page. */
            var wrap = document.createElement("div");
            wrap.className = "gb-signin-actions";
            var open = document.createElement("button");
            open.type = "button";
            open.className = "gb-btn gb-btn-primary";
            open.textContent = "Sign in";
            open.setAttribute("aria-expanded", "false");
            var providers = document.createElement("div");
            providers.className = "gb-providers";
            providers.hidden = true;
            ["github", "google", "discord"].forEach(function (provider) {
                var b = document.createElement("button");
                b.type = "button";
                b.className = "gb-btn";
                var label = { github: "GitHub", google: "Google", discord: "Discord" }[provider];
                b.innerHTML = PROVIDER_ICONS[provider] + "<span>" + label + "</span>";
                b.setAttribute("aria-label", "Sign in with " + label);
                b.addEventListener("click", function () {
                    client.auth.signInWithOAuth({
                        provider: provider,
                        options: { redirectTo: location.origin + location.pathname },
                    });
                });
                providers.appendChild(b);
            });
            open.addEventListener("click", function () {
                open.hidden = true;
                open.setAttribute("aria-expanded", "true");
                providers.hidden = false;
                providers.querySelector("button").focus();
            });
            wrap.appendChild(open);
            wrap.appendChild(providers);
            authBox.appendChild(wrap);
        }

        function renderEntries(rows) {
            entriesBox.innerHTML = "";
            if (totalEl) totalEl.textContent = String(rows.length);
            if (!rows.length) {
                entriesBox.innerHTML = '<p class="meta gb-empty">No notes yet. Be the first.</p>';
                return;
            }
            rows.forEach(function (row, i) {
                var fig = wallNote(row, Math.min(i, 12));
                if (currentUser && currentUser.id === OWNER_ID) {
                    var del = document.createElement("button");
                    del.type = "button";
                    del.className = "gb-delete";
                    del.setAttribute("aria-label", "Delete this note");
                    del.title = "Delete this note";
                    del.textContent = "\u00D7";
                    del.addEventListener("click", function () {
                        if (!window.confirm("Delete this note?")) return;
                        client
                            .from("guestbook")
                            .delete()
                            .eq("id", row.id)
                            .then(function (res) {
                                if (res.error) {
                                    window.alert("Could not delete this note.");
                                    return;
                                }
                                loadEntries();
                            });
                    });
                    fig.appendChild(del);
                }
                entriesBox.appendChild(fig);
            });
        }

        function loadEntries() {
            loadRows(client).then(function (res) {
                if (res.error) {
                    entriesBox.innerHTML =
                        '<p class="meta gb-empty">Could not load the guestbook right now.</p>';
                    return;
                }
                lastRows = res.data;
                entriesLoaded = true;
                renderEntries(lastRows);
            });
        }

        form.addEventListener("submit", function (e) {
            e.preventDefault();
            var message = textarea.value.trim();
            if (!message) return;
            client.auth.getUser().then(function (res) {
                var user = res.data.user;
                if (!user) return;
                client
                    .from("guestbook")
                    .insert({
                        message: message,
                        name: displayName(user),
                        avatar_url: (user.user_metadata || {}).avatar_url || null,
                    })
                    .then(function (ins) {
                        if (!ins.error) {
                            textarea.value = "";
                            loadEntries();
                        }
                    });
            });
        });

        function setCurrentUser(user) {
            currentUser = user;
            renderAuth(user);
            if (entriesLoaded) renderEntries(lastRows);
        }

        client.auth.onAuthStateChange(function (_event, session) {
            setCurrentUser(session ? session.user : null);
        });
        client.auth.getSession().then(function (res) {
            setCurrentUser(res.data.session ? res.data.session.user : null);
        });
        loadEntries();
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", mount);
    } else {
        mount();
    }
})();
