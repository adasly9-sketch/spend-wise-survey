import { beforeEach, describe, expect, it, vi } from "vitest";
import { surveySubmissionSchema } from "./survey-submission";

const mocks = vi.hoisted(() => ({
  peerIP: "192.0.2.10" as string | undefined,
  hostname: "empiricalsurvey.lovable.app",
  maybeSingle: vi.fn(),
  rpc: vi.fn(),
}));
vi.mock("@tanstack/react-start/server", () => ({
  getRequestIP: () => mocks.peerIP,
  getRequestUrl: () => new URL(`https://${mocks.hostname}/`),
}));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: mocks.maybeSingle }) }) }),
    rpc: mocks.rpc,
  },
}));

import { canonicalizeIP, resolveVisitorIP, readSurveyAccess, saveSurveySubmission } from "./survey-submission.server";

function validInput() {
  return {
    submissionId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    consented: true,
    part1: { age: 24, gender: "Female", nationality: "Polish", spendRange: "1-5", career: "Student", email: null },
    answers: Object.fromEntries(Array.from({ length: 50 }, (_, i) => [String(i + 1), 3])),
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.peerIP = "192.0.2.10";
  mocks.hostname = "empiricalsurvey.lovable.app";
  vi.stubEnv("SURVEY_IP_HASH_SECRET", "test-only-secret-not-used-by-the-app");
});

describe("validated completed study", () => {
  it("requires consent and Part 1", () => {
    expect(surveySubmissionSchema.safeParse({ ...validInput(), consented: false }).success).toBe(false);
    expect(surveySubmissionSchema.safeParse({ ...validInput(), part1: null }).success).toBe(false);
  });
  it("allows an omitted optional email but requires all 50 valid answers", () => {
    expect(surveySubmissionSchema.safeParse(validInput()).success).toBe(true);
    const input = validInput();
    delete input.answers["18"];
    expect(surveySubmissionSchema.safeParse(input).success).toBe(false);
    expect(surveySubmissionSchema.safeParse({ ...validInput(), answers: { ...validInput().answers, 18: 6 } }).success).toBe(false);
  });
  it("rejects client-supplied IP addresses and scores", () => {
    expect(surveySubmissionSchema.safeParse({ ...validInput(), ip: "192.0.2.99" }).success).toBe(false);
    expect(surveySubmissionSchema.safeParse({ ...validInput(), scores: {} }).success).toBe(false);
  });
});

describe("IP allowance", () => {
  it.each([0, 1, 2])("allows access after %i completed submissions", async (count) => {
    mocks.maybeSingle.mockResolvedValue({ data: { submission_ids: Array(count).fill("receipt") }, error: null });
    expect(await readSurveyAccess()).toBe("available");
  });
  it("blocks access after exactly three completed submissions", async () => {
    mocks.maybeSingle.mockResolvedValue({ data: { submission_ids: ["one", "two", "three"] }, error: null });
    expect(await readSurveyAccess()).toBe("blocked");
  });
  it("opening the study never writes a counter or response", async () => {
    mocks.maybeSingle.mockResolvedValue({ data: null, error: null });
    expect(await readSurveyAccess()).toBe("available");
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("sends a completed submission to the atomic operation with server-computed scores", async () => {
    mocks.rpc.mockResolvedValue({ data: "saved", error: null });
    expect(await saveSurveySubmission(surveySubmissionSchema.parse(validInput()))).toBe("saved");
    expect(mocks.rpc).toHaveBeenCalledWith("submit_limited_survey", expect.objectContaining({
      p_submission_id: validInput().submissionId,
      p_response: expect.objectContaining({ scores: { openness: 30, conscientiousness: 30, extraversion: 30, agreeableness: 30, neuroticism: 30 } }),
    }));
  });
  it("rejects a fourth submission and retains the same receipt for retries", async () => {
    mocks.rpc.mockResolvedValue({ data: "limit_reached", error: null });
    const input = surveySubmissionSchema.parse(validInput());
    expect(await saveSurveySubmission(input)).toBe("limit_reached");
    expect(await saveSurveySubmission(input)).toBe("limit_reached");
    expect(mocks.rpc.mock.calls[0]?.[1].p_submission_id).toBe(mocks.rpc.mock.calls[1]?.[1].p_submission_id);
  });
  it("fails closed if the IP or secret is unavailable", async () => {
    mocks.peerIP = undefined;
    expect(await readSurveyAccess()).toBe("unavailable");
    expect(await saveSurveySubmission(surveySubmissionSchema.parse(validInput()))).toBe("unavailable");
    expect(mocks.rpc).not.toHaveBeenCalled();
    mocks.peerIP = "192.0.2.10";
    vi.stubEnv("SURVEY_IP_HASH_SECRET", "");
    expect(await saveSurveySubmission(surveySubmissionSchema.parse(validInput()))).toBe("unavailable");
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it("reports failed database writes as unavailable rather than saved", async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: { message: "failure" } });
    expect(await saveSurveySubmission(surveySubmissionSchema.parse(validInput()))).toBe("unavailable");
  });
  it("normalizes equivalent IP spellings and rejects invalid or shared proxy addresses", () => {
    expect(canonicalizeIP("2001:0db8:0000:0000:0000:0000:0000:0001")).toBe(canonicalizeIP("2001:db8::1"));
    expect(canonicalizeIP("::ffff:192.0.2.10")).toBe("192.0.2.10");
    expect(canonicalizeIP("192.0.2.10, 192.0.2.20")).toBeNull();
    expect(resolveVisitorIP("2a06:98c0:3600::103", "empiricalsurvey.lovable.app", false)).toBeNull();
    expect(resolveVisitorIP(undefined, "empiricalsurvey.lovable.app", true)).toBeNull();
  });
});