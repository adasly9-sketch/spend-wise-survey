import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { useT } from "@/lib/i18n";
import { surveyAccessOptions } from "@/lib/survey-access";

export function SurveyAccessGate({ children }: { children: ReactNode }) {
  const { data } = useSuspenseQuery(surveyAccessOptions());
  const queryClient = useQueryClient();
  const router = useRouter();
  const { t } = useT();
  if (data === "available") return children;
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-16">
      <section className="w-full max-w-lg rounded-2xl border border-border bg-card p-8 text-center shadow-sm" role="status">
        <h1 className="text-2xl font-bold text-foreground">{t(data === "blocked" ? "access_blocked_title" : "access_unavailable_title")}</h1>
        <p className="mt-4 leading-relaxed text-muted-foreground">{t(data === "blocked" ? "q_error_limit" : "access_unavailable_note")}</p>
        {data === "unavailable" ? <button type="button" className="mt-6 rounded-lg bg-primary px-5 py-3 font-semibold text-primary-foreground" onClick={async () => {
          await queryClient.invalidateQueries({ queryKey: ["survey-access"] });
          await router.invalidate();
        }}>{t("access_retry")}</button> : null}
      </section>
    </div>
  );
}

export function SurveyAccessError() {
  const router = useRouter();
  const { t } = useT();
  return <div className="min-h-screen bg-background px-4 py-16 text-center">
    <h1 className="text-2xl font-bold">{t("access_unavailable_title")}</h1>
    <p className="mt-4">{t("access_unavailable_note")}</p>
    <button type="button" className="mt-6 rounded-lg bg-primary px-5 py-3 font-semibold text-primary-foreground" onClick={() => router.invalidate()}>{t("access_retry")}</button>
  </div>;
}