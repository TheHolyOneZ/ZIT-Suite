import { useQuery } from "@tanstack/react-query";
import { commands, unwrap, type Repo } from "@/core/ipc";
import { queryClient } from "@/core/query";
import { useScopeKey, useSession } from "@/core/store/session";

let freshNext = false;

export function refreshRepos() {
  freshNext = true;
  return queryClient.invalidateQueries({ queryKey: ["repos"] });
}

function useListQuery() {
  const scope = useScopeKey();
  const org = useSession((s) => s.org);
  return {
    queryKey: ["repos", ...scope],
    queryFn: () => {
      const fresh = freshNext;
      freshNext = false;
      return unwrap(commands.reposList(org, fresh));
    },
  };
}

export function useRepoList() {
  return useQuery({ ...useListQuery(), refetchInterval: 60_000 });
}

const sameRepo = (a: string | undefined, b: string) => a?.toLowerCase() === b.toLowerCase();

export function useRepo(fullName: string | null): Repo | undefined {
  const listed = useQuery({
    ...useListQuery(),
    enabled: !!fullName,
    select: (list) => list.find((r) => sameRepo(r.full_name, fullName ?? "")) ?? null,
  });
  const single = useQuery({
    queryKey: ["repo", fullName?.toLowerCase()],
    queryFn: () => unwrap(commands.reposGet(fullName!)),
    enabled: !!fullName && listed.data === null,
    staleTime: 5 * 60_000,
    retry: false,
  });
  return listed.data ?? single.data;
}

export function replaceRepo(repo: Repo) {
  queryClient.setQueriesData<unknown>({ queryKey: ["repos"] }, (old: unknown) =>
    Array.isArray(old)
      ? old.map((r: Partial<Repo>) => (sameRepo(r?.full_name, repo.full_name) ? repo : r))
      : old,
  );
  queryClient.setQueryData(["repo", repo.full_name.toLowerCase()], repo);
}
