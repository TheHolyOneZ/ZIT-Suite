import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Globe, Lock } from "lucide-react";
import { commands, unwrap, type Repo } from "@/core/ipc";
import { replaceRepo } from "@/core/data/repos";
import { toastError } from "@/core/errors";
import { toast } from "@/core/store/toasts";
import { Button, useConfirmClick } from "@/ui";
import { visibilityChange } from "./model";

export function VisibilityLabel({ repo }: { repo: Repo }) {
  const { t } = useTranslation("home");
  const Icon = repo.private ? Lock : Globe;
  return (
    <span className="flex shrink-0 items-center gap-1">
      <Icon size={12} />
      {t(repo.private ? "visibility.private" : "visibility.public")}
    </span>
  );
}

export function VisibilityButton({ repo }: { repo: Repo }) {
  const { t } = useTranslation("home");
  const [busy, setBusy] = useState(false);
  const change = visibilityChange(repo);
  const confirm = useConfirmClick(async () => {
    setBusy(true);
    try {
      const updated = await unwrap(commands.reposSetPrivate(repo.full_name, !repo.private));
      replaceRepo(updated);
      toast({
        kind: "success",
        title: t(updated.private ? "visibility.nowPrivate" : "visibility.nowPublic", {
          repo: updated.full_name,
        }),
      });
    } catch (e) {
      toastError(e);
    } finally {
      setBusy(false);
    }
  }, 5000);
  if (change === "none") return null;
  const blocked = change === "fork" || change === "archived";
  const action = t(repo.private ? "visibility.makePublic" : "visibility.makePrivate");
  const warning = repo.private
    ? t("visibility.surePublic")
    : repo.stargazers_count > 0
      ? t("visibility.sureStars", { count: repo.stargazers_count })
      : t("visibility.surePrivate");
  return (
    <span className="flex shrink-0" title={blocked ? t(`visibility.${change}`) : undefined}>
      <Button
        size="sm"
        variant={confirm.armed ? "danger" : "ghost"}
        icon={repo.private ? Globe : Lock}
        disabled={blocked}
        loading={busy}
        onClick={(e) => e.detail < 2 && confirm.onClick()}
      >
        {confirm.armed ? warning : action}
      </Button>
    </span>
  );
}
