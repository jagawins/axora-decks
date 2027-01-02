import { lazy, Suspense, useEffect, useState } from "react";
import { onUpgradeAsked } from "@/lib/pro-gate";

const UpgradeGateModal = lazy(() =>
  import("./UpgradeGateModal").then((m) => ({ default: m.UpgradeGateModal })),
);

/** One upgrade prompt for every Pro feature in the app. */
export function ProGateHost() {
  const [feature, setFeature] = useState<string | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(
    () =>
      onUpgradeAsked((asked) => {
        setFeature(asked);
        setOpen(true);
      }),
    [],
  );

  if (!feature) return null;
  return (
    <Suspense fallback={null}>
      <UpgradeGateModal open={open} onOpenChange={setOpen} feature={feature} />
    </Suspense>
  );
}
