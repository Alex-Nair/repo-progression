import "server-only";

export type PullRequestStatus = "awaiting" | "accepted" | "rejected";

const linkPattern = /^(?:https:\/\/)?github\.com\/([a-z\d](?:[a-z\d-]{0,37}[a-z\d])?)\/([a-z\d_.-]{1,100})\/pull\/([1-9]\d*)\/?$/i;

export function parsePullRequestLink(link: string) {
  const match = linkPattern.exec(link.trim());
  if (!match) return null;
  const [, owner, repo, number] = match;
  if (repo === "." || repo === ".." || !Number.isSafeInteger(Number(number))) return null;
  return {
    url: `https://github.com/${owner}/${repo}/pull/${number}`,
    endpoint: `https://api.github.com/repos/${owner}/${repo}/pulls/${number}`,
    repository: `${owner}/${repo}`.toLowerCase(),
  };
}

type PullRequestDetails = { status: PullRequestStatus; baseRepository: string | null };

export async function fetchPullRequest(endpoint: string, verify = false): Promise<PullRequestDetails | "missing" | "unavailable"> {
  const headers = new Headers({ Accept: "application/vnd.github+json" });
  const token = process.env.GITHUB_TOKEN?.trim();
  if (token) headers.set("Authorization", `Bearer ${token}`);

  try {
    const response = await fetch(endpoint, {
      headers,
      signal: AbortSignal.timeout(5_000),
      ...(verify ? { cache: "no-store" } : { next: { revalidate: 60 } }),
    });
    if (response.status === 404) return "missing";
    if (!response.ok) return "unavailable";

    const data: { merged?: boolean; state?: string; base?: { repo?: { full_name?: string } } } = await response.json();
    const fullName = data.base?.repo?.full_name;
    const baseRepository = typeof fullName === "string" ? fullName.toLowerCase() : null;
    if (data.merged === true) return { status: "accepted", baseRepository };
    if (data.state === "closed" && data.merged === false) return { status: "rejected", baseRepository };
    if (data.state === "open") return { status: "awaiting", baseRepository };
    return "unavailable";
  } catch {
    return "unavailable";
  }
}

export async function loadPullRequestStatuses(links: string[]) {
  const statuses = new Map<string, PullRequestStatus>();
  const unique = [...new Set(links)];
  for (let start = 0; start < unique.length; start += 8) {
    await Promise.all(unique.slice(start, start + 8).map(async (link) => {
      const parsed = parsePullRequestLink(link);
      const details = parsed ? await fetchPullRequest(parsed.endpoint) : "unavailable";
      if (typeof details === "object") statuses.set(link, details.status);
    }));
  }
  return statuses;
}
