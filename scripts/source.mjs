import { documents } from "../lib/source-fixture.ts";
import { signedHeaders } from "../lib/signatures.ts";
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
  documents: await documents(0),
};
export async function nextRevision(previous, datProposalId, record, note) {
  const index = previous.sourceRevision + 1;
  return {
    ...previous,
    datProposalId,
    previousSourceRecordId: previous.sourceRecordId,
    sourceRecordId: record,
    sourceRevision: index,
    revisionNote: note,
    approvalChain: source.approvalChain.map((a, i) =>
      i === 2 ? a : { ...a, evidenceRef: record + "-e" + (i + 1) },
    ),
    documents: await documents(index),
  };
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  if (!process.env.DAT_SOURCE_TOKEN || process.env.DAT_MODE !== "synthetic")
    throw Error("Run setup first");
  const n = Number(process.argv[2] ?? 0);
  if (![0, 1, 2].includes(n) || (n && !process.argv[3]))
    throw Error("Expected 0 or 1/2 followed by DAT proposal ID");
  let payload = source;
  for (let i = 1; i <= n; i++)
    payload = await nextRevision(
      payload,
      process.argv[3],
      String([9, 35, 48][i]),
      "Simulasi koreksi " + i,
    );
  const body = JSON.stringify(payload);
  const r = await fetch("http://127.0.0.1:3000/api/v1/integrations/proposals", {
    method: "POST",
    redirect: "error",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + process.env.DAT_SOURCE_TOKEN,
      ...signedHeaders("demo-" + payload.sourceRecordId, body),
    },
    body,
  });
  console.log(r.status, await r.json());
  if (!r.ok) process.exitCode = 1;
}
