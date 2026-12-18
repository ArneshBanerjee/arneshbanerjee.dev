/* Blog posts: code highlighting, the view count and comments (the same
   Supabase project as the guestbook), and the hover tooltips on the
   charts in the Amazon ML Challenge post. The page names its post with
   data-slug on <body>. */
if (window.hljs) window.hljs.highlightAll();

/* stats: view count + comments, via the same supabase project
   used by the homepage guestbook (github / google / discord) */
(function () {
    var SUPABASE_URL = "https://xluufzlkbswagaztkyor.supabase.co";
    var SUPABASE_ANON_KEY =
        "sb_publishable_PaB6It2CiVoRPDCzFmW3Xg_68xOleVH";
    var POST_SLUG = document.body.getAttribute("data-slug");

    var viewsEl = document.getElementById("blog-views");
    if (!POST_SLUG || !window.supabase || !viewsEl) return;
    var authBox = document.getElementById("cm-auth");
    var form = document.getElementById("cm-form");
    var textarea = document.getElementById("cm-message");
    var entriesBox = document.getElementById("cm-entries");

    var client = window.supabase.createClient(
        SUPABASE_URL,
        SUPABASE_ANON_KEY
    );

    /* only the site owner sees delete controls; enforced for
       real by an RLS policy in Supabase keyed to the same id */
    var OWNER_ID = "3f2edf74-4f4b-4fe1-b62d-379d3bca2b0e";
    var currentUser = null;
    var lastRows = [];
    var entriesLoaded = false;

    /* count at most once per tab session */
    var sessionKey = "blog_view_counted_" + POST_SLUG;
    var rpcCall = sessionStorage.getItem(sessionKey)
        ? client
              .from("blog_stats")
              .select("views")
              .eq("slug", POST_SLUG)
              .maybeSingle()
              .then(function (res) {
                  return { data: res.data ? res.data.views : 0, error: res.error };
              })
        : client
              .rpc("increment_blog_views", { post_slug: POST_SLUG })
              .then(function (res) {
                  if (!res.error) sessionStorage.setItem(sessionKey, "1");
                  return res;
              });
    rpcCall
        .then(function (res) {
            if (res.error || res.data == null) {
                viewsEl.textContent = "";
                return;
            }
            var n = res.data;
            viewsEl.textContent = n.toLocaleString("en-US") + (n === 1 ? " view" : " views");
                viewsEl.parentNode.hidden = false;
        })
        .catch(function () {
            viewsEl.textContent = "";
        });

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
        if (user) {
            var p = document.createElement("p");
            p.className = "meta";
            p.appendChild(
                document.createTextNode(
                    "Signed in as " + displayName(user) + " · "
                )
            );
            var out = document.createElement("a");
            out.href = "#comments";
            out.textContent = "sign out";
            out.addEventListener("click", function (e) {
                e.preventDefault();
                client.auth.signOut();
            });
            p.appendChild(out);
            authBox.appendChild(p);
            form.hidden = false;
        } else {
            form.hidden = true;
            var providerIcons = {
                github:
                    '<svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8z"/></svg>',
                google:
                    '<svg viewBox="0 0 18 18" aria-hidden="true"><path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92a8.78 8.78 0 0 0 2.68-6.62z"/><path fill="#34A853" d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.91-2.26c-.8.54-1.84.86-3.05.86-2.34 0-4.33-1.58-5.04-3.71H.96v2.33A9 9 0 0 0 9 18z"/><path fill="#FBBC05" d="M3.96 10.71A5.41 5.41 0 0 1 3.68 9c0-.59.1-1.17.28-1.71V4.96H.96A9 9 0 0 0 0 9c0 1.45.35 2.82.96 4.04l3-2.33z"/><path fill="#EA4335" d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.58A9 9 0 0 0 9 0 9 9 0 0 0 .96 4.96l3 2.33C4.67 5.16 6.66 3.58 9 3.58z"/></svg>',
                discord:
                    '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#5865F2" d="M20.317 4.37a19.79 19.79 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.058a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128c.126-.094.252-.192.372-.291a.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z"/></svg>',
            };
            ["github", "google", "discord"].forEach(function (
                provider
            ) {
                var b = document.createElement("button");
                b.type = "button";
                b.className = "gb-btn";
                b.innerHTML =
                    providerIcons[provider] +
                    "<span>Sign in with " +
                    provider.charAt(0).toUpperCase() +
                    provider.slice(1) +
                    "</span>";
                b.addEventListener("click", function () {
                    client.auth.signInWithOAuth({
                        provider: provider,
                        options: {
                            redirectTo:
                                location.origin +
                                location.pathname,
                        },
                    });
                });
                authBox.appendChild(b);
            });
        }
    }

    function renderEntries(rows) {
        entriesBox.innerHTML = "";
        if (!rows.length) {
            entriesBox.innerHTML =
                '<p class="meta">No comments yet. Be the first.</p>';
            return;
        }
        rows.forEach(function (row) {
            var div = document.createElement("div");
            div.className = "gb-entry";
            if (row.avatar_url) {
                var img = document.createElement("img");
                img.className = "gb-avatar";
                img.src = row.avatar_url;
                img.alt = "";
                /* provider avatar URLs expire; drop it if it 404s */
                img.onerror = function () {
                    img.remove();
                };
                div.appendChild(img);
            }
            var body = document.createElement("div");
            body.className = "gb-body";
            var head = document.createElement("div");
            var name = document.createElement("span");
            name.className = "gb-name";
            name.textContent = row.name;
            head.appendChild(name);
            var date = document.createElement("span");
            date.className = "gb-date";
            date.textContent = new Date(
                row.created_at
            ).toLocaleDateString("en-US", {
                year: "numeric",
                month: "short",
                day: "numeric",
            });
            head.appendChild(date);
            body.appendChild(head);
            var text = document.createElement("p");
            text.className = "gb-text";
            text.textContent = row.message;
            body.appendChild(text);
            div.appendChild(body);
            if (currentUser && currentUser.id === OWNER_ID) {
                var del = document.createElement("button");
                del.type = "button";
                del.className = "gb-delete";
                del.setAttribute("aria-label", "Delete this comment");
                del.title = "Delete this comment";
                del.textContent = "×";
                del.addEventListener("click", function () {
                    if (!window.confirm("Delete this comment?")) return;
                    client
                        .from("blog_comments")
                        .delete()
                        .eq("id", row.id)
                        .then(function (res) {
                            if (res.error) {
                                window.alert(
                                    "Could not delete this comment."
                                );
                                return;
                            }
                            loadEntries();
                        });
                });
                div.appendChild(del);
            }
            entriesBox.appendChild(div);
        });
    }

    function loadEntries() {
        client
            .from("blog_comments")
            .select("id, user_id, name, avatar_url, message, created_at")
            .eq("post_slug", POST_SLUG)
            .order("created_at", { ascending: false })
            .limit(200)
            .then(function (res) {
                if (res.error) {
                    entriesBox.innerHTML =
                        '<p class="meta">Could not load ' +
                        "the comments right now.</p>";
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
                .from("blog_comments")
                .insert({
                    post_slug: POST_SLUG,
                    message: message,
                    name: displayName(user),
                    avatar_url:
                        (user.user_metadata || {}).avatar_url ||
                        null,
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
        setCurrentUser(
            res.data.session ? res.data.session.user : null
        );
    });
    loadEntries();
})();

/* interactive charts: one tooltip per chart, driven by hover, tap and keyboard focus */
(function () {
    var hideAll = [];
    document.querySelectorAll("svg.viz").forEach(function (svg) {
        var fig = svg.closest("figure");
        if (!fig) return;
        fig.classList.add("viz-fig");
        var tip = document.createElement("div");
        tip.className = "viz-tip";
        tip.setAttribute("aria-hidden", "true");
        var val = document.createElement("strong");
        var lab = document.createElement("span");
        tip.appendChild(val);
        tip.appendChild(lab);
        fig.appendChild(tip);
        var active = null;

        function place(x, y) {
            var fr = fig.getBoundingClientRect();
            var tw = tip.offsetWidth, th = tip.offsetHeight;
            /* above the pointer (clear of a finger), below only when there is no room */
            var left = x - fr.left + 12, top = y - fr.top - th - 12;
            if (left + tw > fr.width) left = x - fr.left - tw - 12;
            if (left < 0) left = 0;
            if (top < 0) top = y - fr.top + 16;
            tip.style.transform = "translate(" + left + "px," + top + "px)";
        }
        function show(item, x, y) {
            if (active && active !== item) active.classList.remove("is-active");
            active = item;
            item.classList.add("is-active");
            svg.classList.add("has-active");
            val.textContent = item.getAttribute("data-v");
            lab.textContent = item.getAttribute("data-l");
            tip.classList.add("show");
            place(x, y);
        }
        function hide() {
            if (active) active.classList.remove("is-active");
            active = null;
            svg.classList.remove("has-active");
            tip.classList.remove("show");
        }
        hideAll.push(hide);

        svg.querySelectorAll(".viz-item").forEach(function (item) {
            item.addEventListener("pointerenter", function (e) { show(item, e.clientX, e.clientY); });
            item.addEventListener("pointermove", function (e) {
                if (active === item) place(e.clientX, e.clientY);
                else show(item, e.clientX, e.clientY);
            });
            item.addEventListener("focus", function () {
                var r = item.querySelector(".viz-bar, .viz-dot").getBoundingClientRect();
                show(item, r.right, r.top);
            });
            item.addEventListener("blur", hide);
        });
        /* a mouse leaving hides it; a tap keeps it until the next tap elsewhere */
        svg.addEventListener("pointerleave", function (e) {
            if (e.pointerType === "mouse") hide();
        });
    });
    document.addEventListener("pointerdown", function (e) {
        if (!e.target.closest || !e.target.closest(".viz-item")) hideAll.forEach(function (h) { h(); });
    });
})();
