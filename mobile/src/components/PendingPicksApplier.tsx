import { useApplyPendingPicks } from "../hooks/useApplyPendingPicks";
import { AppText } from "./ui/AppText";

export function PendingPicksApplier() {
  const { applyFailure } = useApplyPendingPicks();
  if (!applyFailure) {
    return null;
  }
  return (
    <AppText variant="caption" style={{ color: "#ff6b6b" }}>
      {applyFailure}
    </AppText>
  );
}
