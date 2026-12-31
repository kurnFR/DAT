import {
  FileText,
  Building2,
  CloudUpload,
  ChevronRight,
  Plus,
} from "lucide-react";
import { label, date, type Item } from "../lib/client";
import { Status } from "./review";

export function NewProposal({ onClick }: { onClick?: () => void }) {
  return (
    <button className="primary" data-guide="new" onClick={onClick}>
      <Plus />
      Proposal baru
    </button>
  );
}

export function ProposalRow({
  item: i,
  meta,
  open,
}: {
  item: Item;
  meta?: React.ReactNode;
  open?: (id: string) => void;
}) {
  return (
    <button
      className="gridrow record"
      data-guide="record"
      onClick={() => open?.(i.id)}
    >
      <span className="row subject">
        <span className="paper">
          <FileText />
        </span>
        <span>
          <strong>{i.title}</strong>
          <small>
            {label(i)} · R{i.revision_no} · {i.number}
          </small>
          {meta}
        </span>
      </span>
      <span className="row source">
        {i.channel === "MANUAL" ? <CloudUpload /> : <Building2 />}
        {i.channel === "MANUAL" ? "Manual" : "Aplikasi pusat"}
      </span>
      <span className="owner">{i.owner}</span>
      <span className="time">{date(i.created_at)}</span>
      <span className="row-status">
        <Status done={i.verified} correcting={!!i.reason} item={i} />
        {!!i.clarification_count && (
          <small className="thread-badge">
            Klarifikasi · {i.clarification_count}
          </small>
        )}
        {i.failed && <small className="failure">Pengiriman tertunda</small>}
      </span>
      <ChevronRight className="go" />
    </button>
  );
}
