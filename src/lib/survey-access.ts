import { queryOptions } from "@tanstack/react-query";
import { getSurveyAccess } from "./survey-submission.functions";

export const surveyAccessOptions = () => queryOptions({
  queryKey: ["survey-access"],
  queryFn: () => getSurveyAccess(),
  staleTime: 0,
  retry: false,
});