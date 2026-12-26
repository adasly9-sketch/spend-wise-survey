import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { useT } from "@/lib/i18n";
import { surveyAccessOptions } from "@/lib/survey-access";
import { SurveyAccessGate, SurveyAccessError } from "@/components/SurveyAccessGate";

export const Route = createFileRoute("/survey")({
  loader: ({ context }) => context.queryClient.ensureQueryData(surveyAccessOptions()),
  errorComponent: SurveyAccessError,
  notFoundComponent: SurveyAccessError,
  head: () => ({
    meta: [
      { title: "Survey — Physical-Appearance Spending Study" },
      {
        name: "description",
        content:
          "Part 1 of an academic research survey on disposable income spending habits related to physical appearance and personal care.",
      },
      { property: "og:title", content: "Survey — Physical-Appearance Spending Study" },
      {
        property: "og:description",
        content:
          "Part 1 of an academic research survey on disposable income spending habits related to physical appearance and personal care.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => <SurveyAccessGate><SurveyPage /></SurveyAccessGate>,
});

// Stored values stay identical across languages so the data records never change.
const SPEND_RANGES = [
  { value: "0", key: "spend_0" },
  { value: "1-5", key: "spend_1_5" },
  { value: "6-10", key: "spend_6_10" },
  { value: "11-15", key: "spend_11_15" },
  { value: "16-25", key: "spend_16_25" },
  { value: "26-40", key: "spend_26_40" },
  { value: "41-60", key: "spend_41_60" },
  { value: "61+", key: "spend_61" },
] as const;

const GENDER_OPTIONS = [
  { value: "Female", key: "gender_female" },
  { value: "Male", key: "gender_male" },
  { value: "Prefer not to say", key: "gender_na" },
] as const;

interface ErrorState {
  age?: string;
  gender?: string;
  nationality?: string;
  spendRange?: string;
  career?: string;
  email?: string;
}

interface TouchedState {
  age?: boolean;
  gender?: boolean;
  nationality?: boolean;
  spendRange?: boolean;
  career?: boolean;
  email?: boolean;
}

function SurveyPage() {
  const navigate = useNavigate();
  const { t } = useT();

  const [age, setAge] = useState("");
  const [gender, setGender] = useState<string>("");
  const [nationality, setNationality] = useState("");
  const [spendRange, setSpendRange] = useState<string>("");
  const [career, setCareer] = useState("");
  const [email, setEmail] = useState("");
  const [errors, setErrors] = useState<ErrorState>({});
  const [touched, setTouched] = useState<TouchedState>({});

  const ageNum = Number(age);
  const ageValid = age !== "" && Number.isInteger(ageNum) && ageNum >= 16 && ageNum <= 100;
  const genderValid = gender !== "";
  const nationalityValid = nationality.trim().length >= 2;
  const spendValid = spendRange !== "";
  const careerValid = career.trim().length >= 2;
  const emailValid = email.trim() === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

  const validate = () => {
    const next: ErrorState = {};
    if (!ageValid) next.age = t("q_age_err");
    if (!genderValid) next.gender = t("q_gender_err");
    if (!nationalityValid) next.nationality = t("q_nat_err");
    if (!spendValid) next.spendRange = t("q_spend_err");
    if (!careerValid) next.career = t("q_career_err");
    if (!emailValid) next.email = t("q_email_err");
    setErrors(next);
    setTouched({ age: true, gender: true, nationality: true, spendRange: true, career: true, email: true });
    return !next.age && !next.gender && !next.nationality && !next.spendRange && !next.career && !next.email;
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    const payload = {
      age: ageNum,
      gender,
      nationality: nationality.trim(),
      spendRange,
      career: career.trim(),
      email: email.trim() || null,
      submittedAt: new Date().toISOString(),
    };

    try {
      localStorage.setItem("thesis-survey-part1", JSON.stringify(payload));
    } catch {
      /* ignore storage failures */
    }

    navigate({ to: "/questionnaire" });
  };

  return (
    <div className="min-h-screen bg-background px-4 py-10 sm:py-16">
      <div className="mx-auto max-w-2xl">
        {/* Header */}
        <header className="mb-8 text-center">
          <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
            {t("survey_eyebrow")}
          </p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            {t("survey_title")}
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            {t("survey_intro")}
          </p>
          <div className="mt-4 flex items-center justify-center gap-2 text-xs font-medium text-muted-foreground">
            <span className="inline-flex h-6 items-center rounded-full bg-primary px-3 text-primary-foreground">
              {t("step_survey")}
            </span>
            <span aria-hidden>›</span>
            <span className="inline-flex h-6 items-center rounded-full border border-border px-3">
              {t("step_questionnaire")}
            </span>
          </div>
        </header>

        <form
          onSubmit={handleSubmit}
          noValidate
          className="rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-8"
        >
          {/* Q1 — Age */}
          <Field
            number={1}
            label={t("q_age_label")}
            hint={t("q_age_hint")}
            error={touched.age ? errors.age : undefined}
          >
            <input
              type="number"
              inputMode="numeric"
              min={16}
              max={100}
              step={1}
              value={age}
              onChange={(e) => setAge(e.target.value)}
              onBlur={() => setTouched((t2) => ({ ...t2, age: true }))}
              placeholder={t("q_age_ph")}
              className="w-full max-w-[12rem] rounded-lg border border-input bg-background px-3 py-2.5 text-foreground outline-none transition focus:border-ring focus:ring-2 focus:ring-ring/30"
            />
          </Field>

          <Divider />

          {/* Q2 — Gender */}
          <Field
            number={2}
            label={t("q_gender_label")}
            hint={t("q_gender_hint")}
            error={touched.gender ? errors.gender : undefined}
          >
            <div className="flex flex-wrap gap-2">
              {GENDER_OPTIONS.map((opt) => {
                const selected = gender === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      setGender(opt.value);
                      setTouched((t2) => ({ ...t2, gender: true }));
                    }}
                    aria-pressed={selected}
                    className={
                      "rounded-lg border px-4 py-2.5 text-sm font-medium transition " +
                      (selected
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-background text-foreground hover:border-ring hover:bg-accent")
                    }
                  >
                    {t(opt.key)}
                  </button>
                );
              })}
            </div>
          </Field>

          <Divider />

          {/* Q3 — Nationality */}
          <Field
            number={3}
            label={t("q_nat_label")}
            hint={t("q_nat_hint")}
            error={touched.nationality ? errors.nationality : undefined}
          >
            <input
              type="text"
              value={nationality}
              onChange={(e) => setNationality(e.target.value)}
              onBlur={() => setTouched((t2) => ({ ...t2, nationality: true }))}
              placeholder={t("q_nat_ph")}
              className="w-full max-w-sm rounded-lg border border-input bg-background px-3 py-2.5 text-foreground outline-none transition focus:border-ring focus:ring-2 focus:ring-ring/30"
            />
          </Field>

          <Divider />

          {/* Q4 — Spending estimate */}
          <Field
            number={4}
            label={t("q_spend_label")}
            hint={t("q_spend_hint")}
            error={touched.spendRange ? errors.spendRange : undefined}
          >
            <div className="mb-4 border-l-2 border-primary/40 pl-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {t("q_spend_includes")}
              </p>
              <p className="mt-1 text-sm text-foreground">{t("q_spend_examples")}</p>
              <p className="mt-2 text-xs italic text-muted-foreground">
                {t("q_spend_note")}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {SPEND_RANGES.map((opt) => {
                const selected = spendRange === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      setSpendRange(opt.value);
                      setTouched((t2) => ({ ...t2, spendRange: true }));
                    }}
                    aria-pressed={selected}
                    className={
                      "rounded-lg border px-3 py-2.5 text-sm font-medium transition " +
                      (selected
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-background text-foreground hover:border-ring hover:bg-accent")
                    }
                  >
                    {t(opt.key)}
                  </button>
                );
              })}
            </div>
          </Field>

          <Divider />

          {/* Q5 — Career */}
          <Field
            number={5}
            label={t("q_career_label")}
            hint={t("q_career_hint")}
            error={touched.career ? errors.career : undefined}
          >
            <input
              type="text"
              value={career}
              onChange={(e) => setCareer(e.target.value)}
              onBlur={() => setTouched((t2) => ({ ...t2, career: true }))}
              placeholder={t("q_career_ph")}
              className="w-full rounded-lg border border-input bg-background px-3 py-2.5 text-foreground outline-none transition focus:border-ring focus:ring-2 focus:ring-ring/30"
            />
          </Field>

          <Divider />

          {/* Q6 — Email (optional) */}
          <Field
            number={6}
            label={t("q_email_label")}
            hint={t("q_email_hint")}
            error={touched.email ? errors.email : undefined}
          >
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              onBlur={() => setTouched((t2) => ({ ...t2, email: true }))}
              placeholder={t("q_email_ph")}
              className="w-full max-w-sm rounded-lg border border-input bg-background px-3 py-2.5 text-foreground outline-none transition focus:border-ring focus:ring-2 focus:ring-ring/30"
              aria-label={t("q_email_label")}
            />
            <p className="mt-2 text-xs text-muted-foreground">{t("q_email_note")}</p>
          </Field>

          {/* Next */}
          <div className="mt-8 flex flex-col-reverse items-center justify-between gap-3 sm:flex-row">
            <p className="text-xs text-muted-foreground">{t("survey_review")}</p>
            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground shadow-sm transition hover:bg-primary/90 active:scale-[0.99] sm:w-auto"
            >
              {t("survey_next")}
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
          </div>
        </form>

        <footer className="mt-6 text-center text-xs text-muted-foreground">
          {t("survey_footer")}
        </footer>
      </div>
    </div>
  );
}

function Field({
  number,
  label,
  hint,
  error,
  children,
}: {
  number: number;
  label: string;
  hint?: string;
  error?: string | undefined;
  children: React.ReactNode;
}) {
  return (
    <div>
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex h-7 w-7 flex-none items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">
          {number}
        </span>
        <div className="min-w-0">
          <label className="block text-base font-semibold leading-snug text-foreground">
            {label}
          </label>
          {hint ? <p className="mt-1 text-sm text-muted-foreground">{hint}</p> : null}
        </div>
      </div>
      <div className="mt-3 pl-10">{children}</div>
      {error ? (
        <p className="mt-2 pl-10 text-sm font-medium text-destructive">{error}</p>
      ) : null}
    </div>
  );
}

function Divider() {
  return <div className="my-7 h-px w-full bg-border" />;
}
