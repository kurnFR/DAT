// Both demo processes read the same operator configuration at startup.
// An unrecognized setting must never silently resume a paused queue.
export function whatsappPaused() {
  return ![undefined, "0"].includes(process.env.DAT_WA_PAUSED);
}
