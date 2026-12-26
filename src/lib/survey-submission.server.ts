import { isIP } from "node:net";
import { getRequestIP, getRequestUrl } from "@tanstack/react-start/server";
import { computeScores } from "./big5";
import type { SurveySubmission, SurveyAccess, SurveySaveResult } from "./survey-submission";

export function canonicalizeIP(value: string | undefined): string | null {
  if (!value || value !== value.trim() || !isIP(value)) return null;
  if (isIP(value) === 4) return value;
  const normalized = new URL(`http://[${value}]/`).hostname.slice(1, -1).toLowerCase();
  // Treat IPv4 and its mapped IPv6 spelling as the same address.
  if (normalized.startsWith("::ffff:")) {
    const parts = normalized.slice(7).split(":");
    if (parts.length === 2) {
      const high = parseInt(parts[0]!, 16);
      const low = parseInt(parts[1]!, 16);
      return `${high >> 8}.${high & 255}.${low >> 8}.${low & 255}`;
    }
  }
  return normalized;
}

export function resolveVisitorIP(peerIP: string | undefined, hostname: string, development: boolean): string | null {
  const ip = canonicalizeIP(peerIP);
  // Cloudflare's cross-zone Worker address is shared, not a visitor identity.
  if (ip === "2a06:98c0:3600::103") return null;
  if (ip) return ip;
  // The local preview runner may omit the socket IP. Never use this fallback on a hosted app.
  return development && (hostname === "localhost" || hostname === "127.0.0.1") ? "127.0.0.1" : null;
}

async function visitorHash(): Promise<string | null> {
  // No X-Forwarded-For, client-supplied IP field, or browser storage fallback.
  // Nitro's Cloudflare adapter sets the request IP from its edge request.
  const ip = resolveVisitorIP(getRequestIP(), getRequestUrl().hostname, import.meta.env.DEV);
  const secret = process.env["SURVEY_IP_HASH_SECRET"];
  if (!ip || !secret) return null;
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const digest = await crypto.subtle.sign("HMAC", key, encoder.encode(`survey-ip-v1:${ip}`));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function readSurveyAccess(): Promise<SurveyAccess> {
  try {
    const hash = await visitorHash();
    if (!hash) return "unavailable";
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin.from("survey_submission_limits")
      .select("submission_ids").eq("ip_hash", hash).maybeSingle();
    if (error) return "unavailable";
    return (data?.submission_ids.length ?? 0) >= 3 ? "blocked" : "available";
  } catch {
    return "unavailable";
  }
}

export async function saveSurveySubmission(input: SurveySubmission): Promise<SurveySaveResult> {
  try {
    const hash = await visitorHash();
    if (!hash) return "unavailable";
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin.rpc("submit_limited_survey", {
      p_ip_hash: hash,
      p_submission_id: input.submissionId,
      p_response: {
        age: input.part1.age,
        gender: input.part1.gender,
        nationality: input.part1.nationality,
        spend_range: input.part1.spendRange,
        career: input.part1.career,
        email: input.part1.email,
        answers: input.answers,
        scores: { ...computeScores(input.answers) },
      },
    });
    if (error) return "unavailable";
    return data === "saved" || data === "limit_reached" ? data : "unavailable";
  } catch {
    return "unavailable";
  }
}