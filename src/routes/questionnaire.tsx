import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMemo, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  BIG5_ITEMS,
  LIKERT_OPTIONS,
  type Answers,
} from "@/lib/big5";
import { useT } from "@/lib/i18n";
import { submitSurvey } from "@/lib/survey-submission.functions";
import { surveySubmissionSchema } from "@/lib/survey-submission";
import { surveyAccessOptions } from "@/lib/survey-access";
import { SurveyAccessGate, SurveyAccessError } from "@/components/SurveyAccessGate";

export const Route = createFileRoute("/questionnaire")({
  loader: ({ context }) => context.queryClient.ensureQueryData(surveyAccessOptions()),
  errorComponent: SurveyAccessError,
  notFoundComponent: SurveyAccessError,
  head: () => ({
    meta: [
      { title: "Questionnaire — Physical-Appearance Spending Study" },
      {
        name: "description",
        content:
          "Part 2 of the academic research survey: a detailed questionnaire on physical-appearance-related spending.",
      },
      { property: "og:title", content: "Questionnaire — Physical-Appearance Spending Study" },
      {
        property: "og:description",
        content:
          "Part 2 of the academic research survey: a detailed questionnaire on physical-appearance-related spending.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => <SurveyAccessGate><QuestionnairePage /></SurveyAccessGate>,
});

interface Part1Payload {
  age: number;
  gender: string;
  nationality: string;
  spendRange: string;
  career: string;
  email: string | null;
}

// 50 items: 6 pages of 7 + 1 final page of 8.
const PAGE_SIZE = 7;

function buildPages(total: number) {
  const pages: number[][] = [];
  let start = 0;
  while (start < total) {
    const remaining = total - start;
    const size = Math.min(PAGE_SIZE, remaining);
    pages.push(Array.from({ length: size }, (_, i) => start + i));
    start += size;
  }
  return pages;
}

function QuestionnairePage() {
  const navigate = useNavigate();
  const { t, tBig5 } = useT();
  const [pageIndex, setPageIndex] = useState(0);
  const [answers, setAnswers] = useState<Answers>({});
  const save = useServerFn(submitSurvey);
  const mutation = useMutation({ mutationFn: save, retry: false });
  const queryClient = useQueryClient();
  const submissionId = useRef<string | null>(null);
  const submitting = mutation.isPending;
  const [limitReached, setLimitReached] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [translationNoticeOpen, setTranslationNoticeOpen] = useState(false);

  const total = BIG5_ITEMS.length;
  const pages = useMemo(() => buildPages(total), [total]);
  const currentPage = pages[pageIndex] ?? pages[0]!;
  const isLastPage = pageIndex === pages.length - 1;
  const answeredCount = Object.keys(answers).length;
  const progress = Math.round((answeredCount / total) * 100);

  const pageItems = currentPage.map((i) => BIG5_ITEMS[i]!);
  const pageAnswered = pageItems.every((it) => answers[it.id] !== undefined);

  const select = (id: number, value: number) => {
    setAnswers((a) => ({ ...a, [id]: value }));
    setError(null);
  };

  const goNext = () => {
    if (!pageAnswered) return;
    window.scrollTo({ top: 0, behavior: "smooth" });
    setPageIndex((i) => i + 1);
  };

  const goPrev = () => {
    if (pageIndex > 0) {
      window.scrollTo({ top: 0, behavior: "smooth" });
      setPageIndex((i) => i - 1);
    }
  };

  const handleSubmit = async () => {
    if (submitting || limitReached) return;
    if (answeredCount < total) {
      setError(t("q_error_all"));
      return;
    }
    setError(null);

    let part1: Part1Payload | null = null;
    let consented = false;
    try {
      const raw = localStorage.getItem("thesis-survey-part1");
      if (raw) part1 = JSON.parse(raw) as Part1Payload;
      const consent = localStorage.getItem("thesis-consent");
      consented = consent ? JSON.parse(consent).consented === true : false;
    } catch {
      /* ignore */
    }

    submissionId.current ??= crypto.randomUUID();
    const input = surveySubmissionSchema.safeParse({
      submissionId: submissionId.current, consented, part1, answers,
    });
    if (!input.success) {
      setError(t("q_error_part1"));
      return;
    }

    try {
      const result = await mutation.mutateAsync({ data: input.data });
      if (result !== "saved") {
        setLimitReached(result === "limit_reached");
        setError(t(result === "limit_reached" ? "q_error_limit" : "q_error_save"));
        if (result === "limit_reached") queryClient.setQueryData(["survey-access"], "blocked");
        return;
      }
    } catch {
      setError(t("q_error_save"));
      return;
    }

    try {
      localStorage.removeItem("thesis-survey-part1");
    } catch {
      /* ignore */
    }

    // Leave the completed study before rechecking its allowance.
    await navigate({ to: "/debriefing" });
    await queryClient.invalidateQueries({ queryKey: ["survey-access"] });
  };

  return (
    <div className="min-h-screen bg-background px-4 py-10 sm:py-16">
      <div className="mx-auto max-w-2xl">
        {/* Header */}
        <header className="mb-6 text-center">
          <div className="flex items-center justify-center gap-2 text-xs font-medium text-muted-foreground">
            <span className="inline-flex h-6 items-center rounded-full border border-border px-3">
              {t("step_survey")}
            </span>
            <span aria-hidden>›</span>
            <span className="inline-flex h-6 items-center rounded-full bg-primary px-3 text-primary-foreground">
              {t("step_questionnaire")}
            </span>
          </div>
          <h1 className="mt-4 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            {t("questionnaire_title")}
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            {t("questionnaire_intro")}
          </p>
        </header>

        <div className="fixed right-4 top-16 z-40 flex flex-col items-end gap-2">
          <button
            type="button"
            aria-label={t("q_translation_title")}
            aria-expanded={translationNoticeOpen}
            aria-controls="translation-notice"
            onClick={() => setTranslationNoticeOpen((open) => !open)}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-destructive bg-destructive text-xl font-bold text-destructive-foreground shadow-sm transition hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <span aria-hidden="true">!</span>
          </button>
          {translationNoticeOpen ? (
            <aside
              id="translation-notice"
              aria-labelledby="translation-notice-title"
              className="max-h-[calc(100dvh-8rem)] w-72 max-w-[calc(100vw-2rem)] overflow-y-auto rounded-2xl border-2 border-destructive bg-card p-5 text-foreground shadow-sm"
            >
              <h2 id="translation-notice-title" className="text-base font-bold leading-snug">
                {t("q_translation_title")}
              </h2>
              <p className="mt-3 text-base leading-7">
                {t("q_translation_note")}
              </p>
            </aside>
          ) : null}
        </div>

        {/* Progress bar */}
        <div className="sticky top-0 z-10 -mx-4 bg-background/90 px-4 py-3 backdrop-blur">
          <div className="mx-auto max-w-2xl">
            <div className="mb-1.5 flex items-center justify-between text-xs font-medium text-muted-foreground">
              <span>{t("percent_complete", { n: String(progress) })}</span>
              <span>
                {t("page_of", { a: String(pageIndex + 1), b: String(pages.length) })}
              </span>
            </div>
            <div
              className="h-2 w-full overflow-hidden rounded-full bg-secondary"
              role="progressbar"
              aria-valuenow={progress}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={t("questionnaire_title")}
            >
              <div
                className="h-full rounded-full bg-primary transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        </div>

        {/* Questions */}
        <div className="mt-6 space-y-4">
          {pageItems.map((item, idx) => {
            const currentAnswer = answers[item.id];
            return (
              <div
                key={item.id}
                className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6"
              >
                <p className="text-base font-semibold leading-snug text-foreground sm:text-lg">
                  <span className="mr-2 text-muted-foreground">{item.id}.</span>
                  {tBig5(item.id)}
                </p>
                <div
                  className="mt-4 grid grid-cols-1 gap-1.5 sm:grid-cols-5"
                  role="radiogroup"
                  aria-label={`Question ${item.id}`}
                >
                  {LIKERT_OPTIONS.map((opt) => {
                    const selected = currentAnswer === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => select(item.id, opt.value)}
                        title={t(`likert_${opt.value}`)}
                        className={
                          "flex items-center justify-start gap-2 rounded-lg border px-3 py-2.5 text-sm font-medium transition active:scale-[0.99] sm:flex-col sm:justify-center sm:gap-1 sm:px-2 sm:text-center " +
                          (selected
                            ? "border-primary bg-primary text-primary-foreground shadow-sm"
                            : "border-border bg-background text-foreground hover:border-ring hover:bg-accent")
                        }
                      >
                        <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-current text-xs font-bold opacity-80">
                          {opt.value}
                        </span>
                        <span className="text-sm leading-tight sm:text-[11px] sm:font-normal sm:opacity-80">
                          {t(`likert_${opt.value}`)}
                        </span>

                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {error ? (
          <p role="alert" className="mt-4 text-center text-sm font-medium text-destructive">
            {error}
          </p>
        ) : null}

        {/* Navigation */}
        <div className="mt-8 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={goPrev}
            disabled={pageIndex === 0 || submitting}
            className="inline-flex items-center gap-2 rounded-lg border border-border bg-background px-5 py-2.5 text-sm font-medium text-foreground transition hover:bg-accent disabled:cursor-not-allowed disabled:opacity-40"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden
            >
              <path d="M19 12H5M11 6l-6 6 6 6" />
            </svg>
            {t("previous")}
          </button>

          {isLastPage ? (
            <button
              type="button"
              onClick={handleSubmit}
              disabled={submitting || limitReached || answeredCount < total}
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm transition hover:bg-primary/90 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? t("submitting") : t("submit")}
            </button>
          ) : (
            <button
              type="button"
              onClick={goNext}
              disabled={!pageAnswered}
              className="inline-flex items-center gap-2 rounded-lg bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm transition hover:bg-primary/90 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {t("next")}
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden
              >
                <path d="M5 12h14M13 6l6 6-6 6" />
              </svg>
            </button>
          )}
        </div>

        <p className="mt-6 text-center text-xs text-muted-foreground">
          {t("q_bottom_note")}{" "}
          <Link to="/survey" className="underline underline-offset-2 hover:text-foreground">
            {t("back_to_survey")}
          </Link>
        </p>
      </div>
    </div>
  );
}
