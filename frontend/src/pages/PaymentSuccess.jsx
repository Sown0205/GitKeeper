import { useEffect, useCallback } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Loader2, CheckCircle, XCircle } from "lucide-react";
import { toast } from "sonner";
import api from "@/lib/api";

const PaymentSuccess = ({ refreshUser }) => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const checkPaymentAndRedirect = useCallback(async (sessionId) => {
    try {
      let attempts = 0;
      const maxAttempts = 15;
      
      while (attempts < maxAttempts) {
        const response = await api.get(`/payments/status/${sessionId}`);
        
        if (response.data.payment_status === 'paid') {
          toast.success(`Successfully upgraded to ${response.data.tier.toUpperCase()}!`);
          refreshUser && await refreshUser();
          navigate('/dashboard');
          return;
        }
        
        if (response.data.status === 'expired' || response.data.status === 'cancelled') {
          toast.error('Payment was not completed');
          navigate('/pricing');
          return;
        }
        
        await new Promise(resolve => setTimeout(resolve, 2000));
        attempts++;
      }
      
      // If we've exhausted attempts, assume success and redirect
      toast.info('Payment is being processed. Your tier will update shortly.');
      refreshUser && await refreshUser();
      navigate('/dashboard');
      
    } catch (e) {
      toast.error('Error verifying payment');
      navigate('/pricing');
    }
  }, [refreshUser, navigate]);

  useEffect(() => {
    const sessionId = searchParams.get('session_id');
    if (sessionId) {
      checkPaymentAndRedirect(sessionId);
    } else {
      navigate('/pricing');
    }
  }, [searchParams, checkPaymentAndRedirect, navigate]);

  return (
    <div className="min-h-screen bg-black flex items-center justify-center">
      <div className="text-center">
        <Loader2 className="h-16 w-16 animate-spin text-cyan-400 mx-auto mb-4" />
        <h2 className="text-2xl font-bold text-white mb-2">Verifying Payment</h2>
        <p className="text-gray-400">Please wait while we confirm your upgrade...</p>
      </div>
    </div>
  );
};

export default PaymentSuccess;
