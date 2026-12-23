import { useEffect, useCallback } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import api from "@/lib/api";
import FullPageStatus from "@/components/common/FullPageStatus";
import { getPlan } from "@/lib/plans";

const PaymentSuccess = ({ refreshUser }) => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const checkPaymentAndRedirect = useCallback(async (sessionId, isCancelled) => {
    try {
      let attempts = 0;
      const maxAttempts = 15;
      
      while (attempts < maxAttempts) {
        const response = await api.get(`/payments/status/${sessionId}`);
        if (isCancelled()) return;
        
        if (response.data.payment_status === 'paid') {
          toast.success(`You're on the ${getPlan(response.data.tier).name} plan`);
          refreshUser && await refreshUser();
          navigate('/dashboard');
          return;
        }
        
        if (response.data.status === 'expired' || response.data.status === 'cancelled') {
          toast.error("The payment didn't go through. You haven't changed plan.");
          navigate('/pricing');
          return;
        }
        
        await new Promise(resolve => setTimeout(resolve, 2000));
        if (isCancelled()) return;
        attempts++;
      }
      
      // If we've exhausted attempts, the payment is still processing
      toast.info("Stripe is still processing the payment. Your plan will update when it's done.");
      refreshUser && await refreshUser();
      navigate('/dashboard');
      
    } catch (e) {
      if (isCancelled()) return;
      toast.error("Couldn't confirm the payment. If you were charged, your plan will update shortly.");
      navigate('/pricing');
    }
  }, [refreshUser, navigate]);

  useEffect(() => {
    const sessionId = searchParams.get('session_id');
    if (!sessionId) {
      navigate('/pricing');
      return undefined;
    }

    let cancelled = false;
    checkPaymentAndRedirect(sessionId, () => cancelled);
    return () => { cancelled = true; };
  }, [searchParams, checkPaymentAndRedirect, navigate]);

  return <FullPageStatus title="Confirming your payment">This can take up to half a minute. Keep this page open.</FullPageStatus>;
};

export default PaymentSuccess;
