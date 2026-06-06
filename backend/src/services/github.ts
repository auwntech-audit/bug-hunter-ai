import { Octokit } from "@octokit/rest";

export function createOctokit(accessToken: string): Octokit {
  return new Octokit({ auth: accessToken });
}

export async function getUserRepos(accessToken: string, page = 1, perPage = 30) {
  const octokit = createOctokit(accessToken);
  const { data } = await octokit.repos.listForAuthenticatedUser({
    sort: "updated",
    per_page: perPage,
    page,
    visibility: "all",
  });
  return data;
}

export async function getRepo(accessToken: string, owner: string, repo: string) {
  const octokit = createOctokit(accessToken);
  const { data } = await octokit.repos.get({ owner, repo });
  return data;
}

export async function forkRepo(accessToken: string, owner: string, repo: string) {
  const octokit = createOctokit(accessToken);
  const { data } = await octokit.repos.createFork({ owner, repo });
  return data;
}

export async function getRepoContents(
  accessToken: string,
  owner: string,
  repo: string,
  path = ""
) {
  const octokit = createOctokit(accessToken);
  const { data } = await octokit.repos.getContent({ owner, repo, path });
  return data;
}

export async function createBranch(
  accessToken: string,
  owner: string,
  repo: string,
  branchName: string,
  fromBranch = "main"
) {
  const octokit = createOctokit(accessToken);
  const { data: ref } = await octokit.git.getRef({
    owner,
    repo,
    ref: `heads/${fromBranch}`,
  });
  const { data } = await octokit.git.createRef({
    owner,
    repo,
    ref: `refs/heads/${branchName}`,
    sha: ref.object.sha,
  });
  return data;
}

export async function commitFile(
  accessToken: string,
  owner: string,
  repo: string,
  path: string,
  content: string,
  message: string,
  branch: string,
  sha?: string
) {
  const octokit = createOctokit(accessToken);
  const encoded = Buffer.from(content).toString("base64");
  const { data } = await octokit.repos.createOrUpdateFileContents({
    owner,
    repo,
    path,
    message,
    content: encoded,
    branch,
    ...(sha && { sha }),
  });
  return data;
}

export async function createPullRequest(
  accessToken: string,
  owner: string,
  repo: string,
  title: string,
  body: string,
  head: string,
  base = "main"
) {
  const octokit = createOctokit(accessToken);
  const { data } = await octokit.pulls.create({
    owner,
    repo,
    title,
    body,
    head,
    base,
  });
  return data;
}

export async function searchRepos(accessToken: string, query: string) {
  const octokit = createOctokit(accessToken);
  const { data } = await octokit.search.repos({
    q: query,
    sort: "stars",
    order: "desc",
    per_page: 20,
  });
  return data;
}

export async function getFileContent(
  accessToken: string,
  owner: string,
  repo: string,
  path: string
): Promise<string> {
  const octokit = createOctokit(accessToken);
  const { data } = await octokit.repos.getContent({ owner, repo, path });
  if ("content" in data && data.content) {
    return Buffer.from(data.content, "base64").toString("utf-8");
  }
  throw new Error("Not a file or content unavailable");
}
