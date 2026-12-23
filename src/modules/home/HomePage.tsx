import { useMemo, useRef } from "react";
import { useTranslation } from "react-i18next";
import { FolderDown, FolderPlus, House, SearchX } from "lucide-react";
import { useHotkeys } from "@/core/keyboard";
import { Button, EmptyState, FilterBar, PageHeader, Plotter } from "@/ui";
import { useWorkspaces } from "./api";
import { searchWorkspaces } from "./model";
import { useHomeUi } from "./store";
import { openWorkspace, WorkspaceCard } from "./WorkspaceCard";

export function HomePage() {
  const { t } = useTranslation(["home", "common"]);
  const { data, isLoading } = useWorkspaces();
  const setUi = useHomeUi((s) => s.set);
  const search = useHomeUi((s) => s.search);
  const field = useRef<HTMLInputElement>(null);
  const shown = useMemo(() => searchWorkspaces(data ?? [], search), [data, search]);
  const add = () => setUi({ add: "" });
  const focus = () => field.current?.select();
  useHotkeys({ "/": focus, f: focus });

  return (
    <div className="flex h-full flex-col">
      <PageHeader
        title={t("title")}
        meta={<span>{t("subtitle")}</span>}
        actions={
          <>
            <Button icon={FolderDown} onClick={() => setUi({ clone: [] })}>
              {t("clone.open")}
            </Button>
            <Button variant="primary" icon={FolderPlus} onClick={add}>
              {t("add")}
            </Button>
          </>
        }
      />
      {!!data?.length && (
        <div
          onKeyDown={(e) =>
            e.key === "Enter" && e.target === field.current && shown[0] && openWorkspace(shown[0])
          }
        >
          <FilterBar
            ref={field}
            search={search}
            onSearch={(v) => setUi({ search: v })}
            placeholder={t("search.placeholder")}
            chips={[]}
            right={
              search.trim() && (
                <span className="num text-[12px] text-faint">
                  {t("search.found", { count: shown.length, total: data.length })}
                </span>
              )
            }
          />
        </div>
      )}
      <div className="min-h-0 flex-1 overflow-y-auto p-5">
        {isLoading ? (
          <Plotter />
        ) : !data?.length ? (
          <div className="mx-auto mt-10 max-w-[620px] text-center">
            <div className="mx-auto flex size-14 items-center justify-center rounded-[var(--radius)] border border-line bg-surface text-accent">
              <House size={24} />
            </div>
            <h2 className="mt-4 text-[20px] font-semibold">{t("empty.title")}</h2>
            <p className="mt-2 text-[13px] text-dim">{t("empty.body")}</p>
            <ol className="mt-6 grid grid-cols-3 gap-3 text-left">
              {(["step1", "step2", "step3"] as const).map((s, i) => (
                <li key={s} className="rounded-[var(--radius)] border border-line bg-surface p-3">
                  <div className="num text-[15px] font-semibold text-accent">{i + 1}</div>
                  <div className="mt-1 text-[12.5px]">{t(`empty.${s}`)}</div>
                </li>
              ))}
            </ol>
            <Button variant="primary" icon={FolderPlus} className="mt-6" onClick={add}>
              {t("add")}
            </Button>
          </div>
        ) : !shown.length ? (
          <EmptyState
            icon={<SearchX size={20} />}
            title={t("search.none", { query: search.trim() })}
            body={t("search.noneBody")}
            action={<Button onClick={() => setUi({ search: "" })}>{t("search.clear")}</Button>}
          />
        ) : (
          <div className="mx-auto max-w-[1180px] divide-y divide-line overflow-hidden rounded-[var(--radius-lg)] border border-line bg-surface">
            {shown.map((ws) => (
              <WorkspaceCard key={ws.id} ws={ws} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
