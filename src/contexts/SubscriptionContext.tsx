import { createContext, useContext, useEffect, useState, ReactNode, useCallback, useRef } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { SubscriptionTier, SubscriptionStatus } from '@/lib/subscription';
import { invokeFunction } from '@/lib/supabase-function-client';
import { toast } from 'sonner';

interface SubscriptionContextType {
  subscription: SubscriptionStatus;
  loading: boolean;
  checkSubscription: () => Promise<void>;
  createCheckout: (priceId: string) => Promise<string | null>;
  openCustomerPortal: () => Promise<string | null>;
  cancelSubscription: () => Promise<boolean>;
}

const defaultSubscription: SubscriptionStatus = {
  subscribed: false,
  tier: 'free',
  productId: null,
  subscriptionEnd: null,
};

/** Billing refuses accounts whose email is not proven: say what to do next. */
const explainBillingRefusal = (response: { status: number; error: string | null }) => {
  if (response.status === 403 && response.error) toast.error(response.error, { duration: 12000 });
};

const SubscriptionContext = createContext<SubscriptionContextType | undefined>(undefined);

export const useSubscription = () => {
  const context = useContext(SubscriptionContext);
  if (context === undefined) {
    throw new Error('useSubscription must be used within a SubscriptionProvider');
  }
  return context;
};

interface SubscriptionProviderProps {
  children: ReactNode;
}

export const SubscriptionProvider = ({ children }: SubscriptionProviderProps) => {
  const { user, session } = useAuth();
  const [subscription, setSubscription] = useState<SubscriptionStatus>(defaultSubscription);
  const [loading, setLoading] = useState(false);

  // The plan always comes from the server; never grant a tier from an email here.
  // Deduplication: prevent multiple simultaneous calls
  const checkInFlightRef = useRef(false);
  const lastCheckRef = useRef(0);

  const checkSubscription = useCallback(async () => {
    if (!session?.access_token) {
      setSubscription(defaultSubscription);
      return;
    }

    // Skip if already checking or checked within last 5 seconds
    const now = Date.now();
    if (checkInFlightRef.current || (now - lastCheckRef.current) < 5000) {
      return;
    }
    checkInFlightRef.current = true;
    lastCheckRef.current = now;

    setLoading(true);
    try {
      const response = await invokeFunction<{
        subscribed?: boolean;
        tier?: string;
        product_id?: string;
        subscription_end?: string;
      }>('check-subscription', undefined, {
        headers: { Authorization: `Bearer ${session.access_token}` },
      });

      if (response.error) {
        console.error('[SUBSCRIPTION] Error:', response.error, 'Status:', response.status);
        setSubscription(defaultSubscription);
        return;
      }

      const data = response.data;
      console.log('[SUBSCRIPTION] Response:', JSON.stringify(data));

      setSubscription({
        subscribed: data?.subscribed || false,
        tier: (data?.tier as SubscriptionTier) || 'free',
        productId: data?.product_id || null,
        subscriptionEnd: data?.subscription_end || null,
      });
    } catch (error) {
      console.error('[SUBSCRIPTION] Catch error:', error);
      setSubscription(defaultSubscription);
    } finally {
      setLoading(false);
      checkInFlightRef.current = false;
    }
  }, [session?.access_token]);

  const createCheckout = async (priceId: string): Promise<string | null> => {
    if (!session?.access_token) {
      console.error('No session available for checkout');
      return null;
    }

    try {
      const response = await invokeFunction<{ url?: string }>('create-checkout', { priceId }, {
        headers: { Authorization: `Bearer ${session.access_token}` },
      });

      if (response.error) {
        console.error('Error creating checkout:', response.error);
        explainBillingRefusal(response);
        return null;
      }

      return response.data?.url || null;
    } catch (error) {
      console.error('Error creating checkout:', error);
      return null;
    }
  };

  const openCustomerPortal = async (): Promise<string | null> => {
    if (!session?.access_token) {
      console.error('No session available for customer portal');
      return null;
    }

    try {
      const response = await invokeFunction<{ url?: string }>('customer-portal', undefined, {
        headers: { Authorization: `Bearer ${session.access_token}` },
      });

      if (response.error) {
        console.error('Error opening customer portal:', response.error);
        explainBillingRefusal(response);
        return null;
      }

      return response.data?.url || null;
    } catch (error) {
      console.error('Error opening customer portal:', error);
      return null;
    }
  };

  const cancelSubscription = async (): Promise<boolean> => {
    if (!session?.access_token) {
      console.error('No session available for cancellation');
      return false;
    }

    try {
      const response = await invokeFunction<{ success?: boolean; error?: string }>('cancel-subscription', undefined, {
        headers: { Authorization: `Bearer ${session.access_token}` },
      });

      if (response.error || !response.data?.success) {
        console.error('Error canceling subscription:', response.error || response.data?.error);
        explainBillingRefusal(response);
        return false;
      }

      // Refresh subscription state
      lastCheckRef.current = 0;
      await checkSubscription();
      return true;
    } catch (error) {
      console.error('Error canceling subscription:', error);
      return false;
    }
  };

  // Check subscription on mount and when user changes
  useEffect(() => {
    if (user) {
      checkSubscription();
    } else {
      setSubscription(defaultSubscription);
    }
  }, [user, checkSubscription]);

  // Auto-refresh subscription every 60 seconds when logged in
  useEffect(() => {
    if (!user) return;

    const interval = setInterval(() => {
      checkSubscription();
    }, 60000);

    return () => clearInterval(interval);
  }, [user, checkSubscription]);

  const value = {
    subscription,
    loading,
    checkSubscription,
    createCheckout,
    openCustomerPortal,
    cancelSubscription,
  };

  return (
    <SubscriptionContext.Provider value={value}>
      {children}
    </SubscriptionContext.Provider>
  );
};
