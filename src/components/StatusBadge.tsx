import { DocStatus, DOC_STATUS_LABEL, DOC_STATUS_TONE } from "@/lib/documents";

export const StatusBadge = ({ status }: { status: DocStatus }) => (
  <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium border ${DOC_STATUS_TONE[status]}`}>
    {DOC_STATUS_LABEL[status]}
  </span>
);
