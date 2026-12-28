import { pathToFileURL } from "node:url";
export const source = {
  sourceSystemId: "DEMO",
  departmentCode: "A",
  sourceRecordId: "9",
  rootSourceRecordId: "9",
  sourceRevision: 0,
  proposalNumber: "KP-009",
  title: "Program etalase toko",
  proposalType: "Pemasaran",
  submitterId: "PIC-A",
  managerId: "MANAGER-A",
  sentAt: "2026-12-28T02:00:00Z",
  approvalChain: [
    { sequence: 1, actorId: "PIC-A", status: "APPROVED", evidenceRef: "e1" },
    {
      sequence: 2,
      actorId: "MANAGER-A",
      status: "APPROVED",
      evidenceRef: "e2",
    },
    { sequence: 3, role: "PRESIDENT_DIRECTOR", status: "PENDING" },
  ],
  documents: [
    { order: 1, kind: "MAIN", type: "text/html", versionRef: "demo-9-html" },
    {
      order: 2,
      kind: "ATTACHMENT",
      type: "image/jpeg",
      versionRef: "demo-9-jpg",
    },
  ],
};
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  if (!process.env.DAT_SOURCE_TOKEN || process.env.DAT_MODE !== "synthetic")
    throw Error("Run setup first");
  const r = await fetch("http://127.0.0.1:3000/api/v1/integrations/proposals", {
    method: "POST",
    redirect: "error",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + process.env.DAT_SOURCE_TOKEN,
      "Idempotency-Key": "demo-9",
    },
    body: JSON.stringify(source),
  });
  console.log(r.status, await r.json());
  if (!r.ok) process.exitCode = 1;
}
