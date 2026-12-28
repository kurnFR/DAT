import { createHmac, timingSafeEqual } from "node:crypto";
export type Domain = "INTAKE" | "ENTRA" | "SOURCE" | "CALLBACK" | "ACK";
export function sign(domain: Domain, value: string) {
  const secret = process.env["DAT_SIGN_" + domain];
  if (!secret || secret.length < 32 || process.env.DAT_MODE !== "synthetic")
    throw Error("Run setup:demo -- --upgrade");
  return createHmac("sha256", secret)
    .update("DAT/demo/v1/" + domain + "\n" + value)
    .digest("hex");
}
export function matches(domain: Domain, value: string, tag: string) {
  return (
    /^[a-f0-9]{64}$/.test(tag) &&
    timingSafeEqual(Buffer.from(sign(domain, value)), Buffer.from(tag))
  );
}
export function envelope(key: string, time: string, body: string) {
  return JSON.stringify([
    "POST",
    "/api/v1/integrations/proposals",
    key,
    time,
    body,
  ]);
}
export function signedHeaders(
  key: string,
  body: string,
  time = String(Math.floor(Date.now() / 1000)),
) {
  return {
    "Idempotency-Key": key,
    "X-DAT-Time": time,
    "X-DAT-Signature": sign("INTAKE", envelope(key, time, body)),
  };
}
