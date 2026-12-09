export type GitHubUser = { login: string; name?: string | null; avatar_url?: string };
export type GitHubRepo = {
  id: number;
  name: string;
  full_name: string;
  private: boolean;
  default_branch: string;
  html_url: string;
  permissions?: { push?: boolean; admin?: boolean };
};
export type GitHubWorkflow = { id: number; name: string; path: string; state: string; badge_url?: string };
export type GitHubRun = {
  id: number;
  name: string;
  display_title?: string;
  status: string;
  conclusion: string | null;
  html_url: string;
  created_at: string;
  head_branch: string;
};
export type SyncResult = { commit: string; branch: string; url: string; path: string };

const API = "https://api.github.com";

async function request<T>(token: string, path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API}${path}`, {
    ...init,
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "X-GitHub-Api-Version": "2022-11-28",
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...init.headers
    }
  });
  const body = await response.text();
  let data: unknown = null;
  try { data = body ? JSON.parse(body) : null; } catch { data = body; }
  if (!response.ok) {
    const message = data && typeof data === "object" && "message" in data
      ? String((data as { message: unknown }).message)
      : `GitHub API request failed (${response.status}).`;
    throw new Error(`${message} [HTTP ${response.status}]`);
  }
  return data as T;
}

export async function verifyGitHubToken(token: string): Promise<GitHubUser> {
  return request<GitHubUser>(token, "/user");
}

export async function listGitHubRepos(token: string): Promise<GitHubRepo[]> {
  const pages = await Promise.all([1, 2, 3].map(page =>
    request<GitHubRepo[]>(token, `/user/repos?per_page=100&page=${page}&sort=updated&affiliation=owner,collaborator`)
  ));
  const repos = pages.flat();
  return repos.filter(repo => repo.permissions?.push !== false);
}

export async function syncProjectToGitHub(
  token: string,
  repo: GitHubRepo,
  project: { id: string; name: string; packageName: string; language: string; updatedAt: number; files: { path: string; content: string }[] }
): Promise<SyncResult> {
  const owner = repo.full_name.split("/")[0];
  const repoName = repo.full_name.split("/")[1];
  if (!owner || !repoName) throw new Error("Select a valid GitHub repository.");
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(project.id)) throw new Error("Project ID is invalid for a safe GitHub folder.");
  if (!project.files.length || project.files.length > 200) throw new Error("Project file count is outside the supported sync limit.");
  if (!repo.default_branch || repo.default_branch.length > 255) throw new Error("Repository default branch is invalid.");
  const prefix = "droidlab-projects/" + project.id;
  const seenPaths = new Set<string>();
  const normalizedPaths = new Set<string>();
  const desired = project.files.map(file => {
    const path = file.path.replace(/\\/g, "/");
    const segments = path.split("/");
    const normalizedKey = path.normalize("NFC").toLocaleLowerCase("en-US");
    if (!path || path.startsWith("/") || path.includes("\0") || /^[A-Za-z]:/.test(path) ||
        segments.some(part => !part || part === "." || part === "..") ||
        normalizedKey === "droidlab-project.json" || segments[0].toLowerCase() === ".git" || path.length > 2400) {
      throw new Error("Unsafe or reserved project path: " + file.path);
    }
    if (seenPaths.has(normalizedKey)) throw new Error("Duplicate project path: " + path);
    for (let index = normalizedKey.indexOf("/"); index !== -1; index = normalizedKey.indexOf("/", index + 1)) {
      if (seenPaths.has(normalizedKey.slice(0, index))) throw new Error("File/directory path collision: " + path);
    }
    if ([...normalizedPaths].some(existing => existing.startsWith(normalizedKey + "/") || normalizedKey.startsWith(existing + "/"))) {
      throw new Error("File/directory path collision: " + path);
    }
    seenPaths.add(normalizedKey);
    normalizedPaths.add(normalizedKey);
    if (new TextEncoder().encode(file.content).byteLength > 5 * 1024 * 1024) {
      throw new Error("File exceeds the 5 MB sync limit: " + path);
    }
    return { path: prefix + "/" + path, mode: "100644", type: "blob", content: file.content };
  });
  const metadata = {
    path: `${prefix}/droidlab-project.json`,
    mode: "100644",
    type: "blob",
    content: JSON.stringify({
      format: "droidlab-project",
      schemaVersion: 1,
      name: project.name,
      packageName: project.packageName,
      language: project.language,
      updatedAt: project.updatedAt,
      files: project.files.map(file => file.path)
    }, null, 2)
  };
  const refPath = `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repoName)}/git/ref/heads/${repo.default_branch.split("/").map(encodeURIComponent).join("/")}`;
  const ref = await request<{ object: { sha: string } }>(token, refPath);
  const commit = await request<{ tree: { sha: string } }>(token, `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repoName)}/git/commits/${ref.object.sha}`);
  const tree = await request<{ truncated?: boolean; tree: { path: string; mode: string; type: string; sha?: string }[] }>(
    token,
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repoName)}/git/trees/${commit.tree.sha}?recursive=1`
  );
  if (tree.truncated) throw new Error("Repository tree is too large for a safe complete sync. Use a smaller repository or a dedicated branch.");
  const totalBytes = desired.reduce((sum, entry) => sum + new TextEncoder().encode(entry.content).byteLength, 0);
  if (totalBytes > 10 * 1024 * 1024) throw new Error("Project exceeds the 10 MB total source sync limit.");
  const newPaths = new Set([...desired.map(entry => entry.path), metadata.path]);
  const removals = tree.tree
    .filter(entry => entry.type === "blob" && entry.path.startsWith(`${prefix}/`) && !newPaths.has(entry.path))
    .map(entry => ({ path: entry.path, mode: entry.mode, type: "blob", sha: null }));
  const nextTree = await request<{ sha: string }>(
    token,
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repoName)}/git/trees`,
    { method: "POST", body: JSON.stringify({ base_tree: commit.tree.sha, tree: [...removals, ...desired, metadata] }) }
  );
  const nextCommit = await request<{ sha: string }>(
    token,
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repoName)}/git/commits`,
    {
      method: "POST",
      body: JSON.stringify({
        message: `DroidLab: sync ${project.name}`,
        tree: nextTree.sha,
        parents: [ref.object.sha]
      })
    }
  );
  const latestRef = await request<{ object: { sha: string } }>(
    token,
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repoName)}/git/ref/heads/${repo.default_branch.split("/").map(encodeURIComponent).join("/")}`
  );
  if (latestRef.object.sha !== ref.object.sha) {
    throw new Error("Repository changed while syncing. No commit was applied; refresh the repository and retry to avoid overwriting another update.");
  }
  await request(token, `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repoName)}/git/refs/heads/${repo.default_branch.split("/").map(encodeURIComponent).join("/")}`, {
    method: "PATCH",
    body: JSON.stringify({ sha: nextCommit.sha, force: false })
  });
  return {
    commit: nextCommit.sha,
    branch: repo.default_branch,
    path: prefix,
    url: `https://github.com/${owner}/${repoName}/tree/${encodeURIComponent(repo.default_branch)}/${prefix}`
  };
}

export async function listGitHubWorkflows(token: string, repo: GitHubRepo): Promise<GitHubWorkflow[]> {
  const data = await request<{ workflows: GitHubWorkflow[] }>(
    token,
    `/repos/${repo.full_name}/actions/workflows?per_page=100`
  );
  return data.workflows.filter(workflow => workflow.state === "active");
}

export async function dispatchGitHubWorkflow(token: string, repo: GitHubRepo, workflowId: number, ref: string, inputs: Record<string, string> = {}): Promise<void> {
  if (!Number.isInteger(workflowId) || workflowId <= 0) throw new Error("Select a valid GitHub Actions workflow.");
  if (!ref.trim() || ref.length > 255 || /[\\r\\n]/.test(ref)) throw new Error("Enter a valid branch or tag ref.");
  await request(token, `/repos/${repo.full_name}/actions/workflows/${workflowId}/dispatches`, {
    method: "POST",
    body: JSON.stringify({ ref, inputs })
  });
}

export async function listGitHubRuns(token: string, repo: GitHubRepo): Promise<GitHubRun[]> {
  const data = await request<{ workflow_runs: GitHubRun[] }>(
    token,
    `/repos/${repo.full_name}/actions/runs?per_page=8`
  );
  return data.workflow_runs;
}
