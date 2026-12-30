// Runtime opt-in belongs only to the loopback web service of the synthetic pilot.
export function demoPickerEnabled(
  env: Record<string, string | undefined> = process.env,
) {
  return (
    env.DAT_DEMO_PICKER === "1" &&
    env.DAT_TARGET === "server-pilot" &&
    env.DAT_MODE === "synthetic" &&
    env.DAT_ORIGIN === "http://127.0.0.1:3200"
  );
}
