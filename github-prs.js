// Shared by the build and the browser. Only search public repositories.
const LOGIN = "ArneshBanerjee";
export const SEARCH = "author:" + LOGIN + " type:pr is:public -user:" + LOGIN;
export const UA = LOGIN + "-website";

// Unauthenticated fallback. Same search, fewer fields: there are no diff
// stats and no owner type, both of which the front end already treats as
// optional.
export async function fromREST() {
    const url =
        "https://api.github.com/search/issues?advanced_search=true&per_page=100&q=" +
        encodeURIComponent(SEARCH);

    const gh = await fetch(url, {
        headers: {
            Accept: "application/vnd.github+json",
            ...(typeof window === "undefined" ? { "User-Agent": UA } : {}),
        },
    });

    if (!gh.ok) throw new Error("GitHub REST error: " + gh.status);

    const json = await gh.json();

    return (json.items || [])
        .filter((n) => n && n.pull_request && n.repository_url)
        .map((n) => {
            const nameWithOwner = n.repository_url.replace(
                "https://api.github.com/repos/",
                ""
            );
            const mergedAt = n.pull_request.merged_at;
            return {
                title: n.title,
                url: n.html_url,
                number: n.number,
                state: mergedAt ? "merged" : n.state,
                createdAt: n.created_at,
                date: mergedAt || n.closed_at || n.created_at,
                org: nameWithOwner.split("/")[0],
                repo: nameWithOwner.split("/")[1],
                nameWithOwner: nameWithOwner,
            };
        });
}

// Refresh a static build from GitHub without ever sending a token to visitors.
// The search response omits diff stats and owner types. Keep those from the
// build for existing PRs, and look up details only for new, visible entries.
export async function refreshPullRequests(previous, latest) {
    const rows = await fromREST();
    const known = new Map(previous.map((p) => [p.url, p]));
    const owners = new Map(previous.filter((p) => p.ownerType).map((p) => [p.org, p.ownerType]));
    const prs = rows.map((p) => {
        const old = known.get(p.url);
        return {
            ...(old?.state === p.state ? old : {}),
            ...p,
            ownerType: owners.get(p.org),
        };
    });
    const visible = prs.filter((p) => p.state === "merged")
        .sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, latest);
    await Promise.allSettled(visible.filter((p) => p.additions == null).map(async (p) => {
        const url = "https://api.github.com/repos/" + p.nameWithOwner + "/pulls/" + p.number;
        const res = await fetch(url);
        if (!res.ok) return;
        const data = await res.json();
        p.additions = data.additions;
        p.deletions = data.deletions;
        owners.set(p.org, data.base?.repo?.owner?.type);
    }));
    for (const p of prs) p.ownerType = owners.get(p.org);
    return prs.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}
