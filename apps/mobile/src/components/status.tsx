import { Chip } from "@/components/ui";
import type { FamilyAgent } from "@/lib/family";
import { STATUS_LABEL, useFamilyStatus } from "@/lib/family-status";

/** An agent's live status from the gateway; never assumed "active". */
export function StatusChip({ agent, compact }: { agent: FamilyAgent; compact?: boolean }) {
  const { statusOf } = useFamilyStatus();
  const status = agent.account ? statusOf(agent.id) : "not_set_up";
  const { label, tone } = STATUS_LABEL[status];
  const short =
    compact && status === "not_set_up" ? "Setup" : compact && status === "unknown" ? "—" : label;
  return (
    <Chip tone={tone} dashed={status === "not_set_up" || status === "unknown"}>
      {short}
    </Chip>
  );
}
