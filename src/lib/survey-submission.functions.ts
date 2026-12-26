import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { surveySubmissionSchema } from "./survey-submission";

export const getSurveyAccess = createServerFn({ method: "GET" }).handler(async () => {
  setResponseHeader("Cache-Control", "private, no-store");
  const { readSurveyAccess } = await import("./survey-submission.server");
  return readSurveyAccess();
});

export const submitSurvey = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => surveySubmissionSchema.parse(data))
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    // The public study intentionally requires no account. Identity is derived
    // from this request on the server, never supplied by the participant.
    const { saveSurveySubmission } = await import("./survey-submission.server");
    return saveSurveySubmission(data);
  });