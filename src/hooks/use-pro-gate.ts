import { useCallback } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useSubscription } from "@/contexts/SubscriptionContext";
import { askToUpgrade, type ProFeature } from "@/lib/pro-gate";

/**
 * Stops a free account before it starts a Pro feature, so nothing it recorded
 * or typed is lost. The server makes the real decision; while the plan is
 * still loading the request goes ahead and the server answers.
 */
export function useProGate() {
  const { user } = useAuth();
  const { subscription, loading } = useSubscription();
  const isPaid = subscription.tier !== "free";
  const knownFree = !!user && !loading && !isPaid;

  const allowPro = useCallback(
    (feature: ProFeature): boolean => {
      if (knownFree) askToUpgrade(feature);
      return !knownFree;
    },
    [knownFree],
  );

  return { allowPro, isPaid };
}
