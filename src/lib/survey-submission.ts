import { z } from "zod";

// Keep the data codes identical to Part 1, regardless of the display language.
export const surveySubmissionSchema = z.object({
  submissionId: z.string().uuid(),
  consented: z.literal(true),
  part1: z.object({
    age: z.number().int().min(16).max(100),
    gender: z.enum(["Female", "Male", "Prefer not to say"]),
    nationality: z.string().trim().min(2).max(200),
    spendRange: z.enum(["0", "1-5", "6-10", "11-15", "16-25", "26-40", "41-60", "61+"]),
    career: z.string().trim().min(2).max(500),
    email: z.string().trim().email().max(254).nullable(),
  }),
  answers: z.record(z.number().int().min(1).max(5)).superRefine((answers, ctx) => {
    const keys = Object.keys(answers);
    if (keys.length !== 50 || !Array.from({ length: 50 }, (_, i) => String(i + 1)).every((key) => answers[key] !== undefined)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "All 50 answers are required." });
    }
  }),
}).strict();

export type SurveySubmission = z.infer<typeof surveySubmissionSchema>;
export type SurveyAccess = "available" | "blocked" | "unavailable";
export type SurveySaveResult = "saved" | "limit_reached" | "unavailable";