import { useState, useEffect, useCallback } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, Check, Loader2, Zap, Shield, Star, CreditCard, CheckCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import api from "@/lib/api";
import Header from "@/components/layout/Header";

const PricingPage = ({ user, onLogout, refreshUser }) => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [loading, setLoading] = useState(null);
  const [checkingPayment, setCheckingPayment] = useState(false);
  const [tiers, setTiers] = useState(null);
  const checkPaymentStatus = useCallback(async (sessionId) => {
    setCheckingPayment(true);
    try {
      // Poll for payment status
      let attempts = 0;
      const maxAttempts = 10;
      
      while (attempts < maxAttempts) {
        const response = await api.get(`/payments/status/${sessionId}`);
        
        if (response.data.payment_status === 'paid') {
          toast.success(`Upgraded to ${response.data.tier.toUpperCase()}!`);
          refreshUser && refreshUser();
          navigate('/dashboard');
          return;
        }
        
        if (response.data.status === 'expired' || response.data.status === 'cancelled') {
          toast.error('Payment was not completed');
          break;
        }
        
        // Wait before polling again
        await new Promise(resolve => setTimeout(resolve, 2000));
        attempts++;
      }
      
      toast.info('Payment is being processed. Your tier will update shortly.');
    } catch (e) {
      toast.error('Error checking payment status');
    } finally {
      setCheckingPayment(false);
    }
  }, [refreshUser, navigate]);

  useEffect(() => {
    // Fetch tiers
    api.get('/payments/tiers').then(r => setTiers(r.data.tiers)).catch(() => {});
    
    // Check if returning from payment
    const sessionId = searchParams.get('session_id');
    if (sessionId) {
      checkPaymentStatus(sessionId);
    }
  }, [searchParams, checkPaymentStatus]);

  const handleUpgrade = async (tier) => {
    setLoading(tier);
    try {
      const response = await api.post('/payments/checkout', {
        tier,
        origin_url: window.location.origin
      });
      
      // Redirect to Stripe Checkout
      window.location.href = response.data.checkout_url;
    } catch (e) {
      toast.error(e.response?.data?.detail || 'Failed to start checkout');
      setLoading(null);
    }
  };

  const tierIcons = {
    free: Shield,
    pro: Zap,
    ultimate: Star
  };

  const tierColors = {
    free: 'border-gray-600',
    pro: 'border-cyan-500',
    ultimate: 'border-purple-500'
  };

  const tierBgColors = {
    free: 'bg-gray-900/50',
    pro: 'bg-cyan-900/20',
    ultimate: 'bg-purple-900/20'
  };

  if (checkingPayment) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="h-16 w-16 animate-spin text-cyan-400 mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-white mb-2">Processing Payment</h2>
          <p className="text-gray-400">Please wait while we confirm your payment...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black">
      <div className="scanlines pointer-events-none" />
      <Header user={user} onLogout={onLogout} />
      
      <div className="container mx-auto px-6 py-12">
        <Button 
          variant="ghost" 
          onClick={() => navigate('/dashboard')} 
          className="text-gray-500 hover:text-cyan-400 mb-8"
          data-testid="back-btn"
        >
          <ArrowLeft className="h-5 w-5 mr-2" /> Back
        </Button>
        
        <div className="text-center mb-12">
          <h1 className="text-4xl font-bold text-white mb-4">Choose Your Plan</h1>
          <p className="text-gray-400 text-lg">Upgrade to unlock more features and protect more repositories</p>
          {user.tier !== 'free' && (
            <Badge className="mt-4 bg-green-500/20 text-green-400 border-green-500/50" data-testid="current-tier-indicator">
              <CheckCircle className="h-4 w-4 mr-2" />
              Current Plan: {user.tier.toUpperCase()}
            </Badge>
          )}
        </div>

        <div className="grid md:grid-cols-3 gap-8 max-w-5xl mx-auto">
          {/* Free Tier */}
          <Card className={`bg-black ${tierColors.free} ${tierBgColors.free}`} data-testid="free-tier-card">
            <CardHeader className="text-center pb-2">
              <Shield className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <CardTitle className="text-white text-2xl">Free</CardTitle>
              <CardDescription className="text-gray-500">Get started with basic scanning</CardDescription>
              <div className="mt-4">
                <span className="text-4xl font-bold text-white">$0</span>
                <span className="text-gray-500">/forever</span>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <ul className="space-y-3">
                {(tiers?.free?.features || ['Basic secret scanning', '80+ detection patterns', 'Email alerts']).map((f, i) => (
                  <li key={i} className="flex items-center gap-2 text-gray-400">
                    <Check className="h-4 w-4 text-green-400" />
                    {f}
                  </li>
                ))}
                <li className="flex items-center gap-2 text-gray-400">
                  <Check className="h-4 w-4 text-green-400" />
                  Up to 3 repositories
                </li>
                <li className="flex items-center gap-2 text-gray-400">
                  <Check className="h-4 w-4 text-green-400" />
                  1 webhook automation
                </li>
              </ul>
              <Button 
                className="w-full bg-gray-700 text-gray-300 cursor-default"
                disabled
                data-testid="free-tier-btn"
              >
                {user.tier === 'free' ? 'Current Plan' : 'Included'}
              </Button>
            </CardContent>
          </Card>

          {/* Pro Tier */}
          <Card className={`bg-black ${tierColors.pro} ${tierBgColors.pro} relative`} data-testid="pro-tier-card">
            <div className="absolute -top-3 left-1/2 transform -translate-x-1/2">
              <Badge className="bg-cyan-500 text-black font-bold">POPULAR</Badge>
            </div>
            <CardHeader className="text-center pb-2">
              <Zap className="h-12 w-12 text-cyan-400 mx-auto mb-4" />
              <CardTitle className="text-cyan-400 text-2xl">Pro</CardTitle>
              <CardDescription className="text-gray-500">For serious developers</CardDescription>
              <div className="mt-4">
                <span className="text-4xl font-bold text-white">$10</span>
                <span className="text-gray-500">/one-time</span>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <ul className="space-y-3">
                {(tiers?.pro?.features || ['Unlimited repo scans', '3 webhook automations', 'Priority email alerts', 'Scheduled scans']).map((f, i) => (
                  <li key={i} className="flex items-center gap-2 text-gray-300">
                    <Check className="h-4 w-4 text-cyan-400" />
                    {f}
                  </li>
                ))}
                <li className="flex items-center gap-2 text-gray-300">
                  <Check className="h-4 w-4 text-cyan-400" />
                  Unlimited repositories
                </li>
              </ul>
              <Button 
                className="w-full bg-cyan-500 text-black hover:bg-cyan-400"
                onClick={() => handleUpgrade('pro')}
                disabled={loading || user.tier === 'pro' || user.tier === 'ultimate'}
                data-testid="pro-upgrade-btn"
              >
                {loading === 'pro' ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <CreditCard className="h-4 w-4 mr-2" />
                )}
                {user.tier === 'pro' ? 'Current Plan' : user.tier === 'ultimate' ? 'Downgrade N/A' : 'Upgrade to Pro'}
              </Button>
            </CardContent>
          </Card>

          {/* Ultimate Tier */}
          <Card className={`bg-black ${tierColors.ultimate} ${tierBgColors.ultimate}`} data-testid="ultimate-tier-card">
            <CardHeader className="text-center pb-2">
              <Star className="h-12 w-12 text-purple-400 mx-auto mb-4" />
              <CardTitle className="text-purple-400 text-2xl">Ultimate</CardTitle>
              <CardDescription className="text-gray-500">For teams and enterprises</CardDescription>
              <div className="mt-4">
                <span className="text-4xl font-bold text-white">$20</span>
                <span className="text-gray-500">/one-time</span>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <ul className="space-y-3">
                {(tiers?.ultimate?.features || ['Unlimited repo scans', 'Unlimited webhooks', 'Priority support', 'Advanced analytics']).map((f, i) => (
                  <li key={i} className="flex items-center gap-2 text-gray-300">
                    <Check className="h-4 w-4 text-purple-400" />
                    {f}
                  </li>
                ))}
                <li className="flex items-center gap-2 text-gray-300">
                  <Check className="h-4 w-4 text-purple-400" />
                  Unlimited repositories
                </li>
                <li className="flex items-center gap-2 text-gray-300">
                  <Check className="h-4 w-4 text-purple-400" />
                  Unlimited webhooks
                </li>
              </ul>
              <Button 
                className="w-full bg-purple-500 text-white hover:bg-purple-400"
                onClick={() => handleUpgrade('ultimate')}
                disabled={loading || user.tier === 'ultimate'}
                data-testid="ultimate-upgrade-btn"
              >
                {loading === 'ultimate' ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <CreditCard className="h-4 w-4 mr-2" />
                )}
                {user.tier === 'ultimate' ? 'Current Plan' : 'Upgrade to Ultimate'}
              </Button>
            </CardContent>
          </Card>
        </div>

        {/* Features Comparison */}
        <div className="mt-16 max-w-4xl mx-auto">
          <h2 className="text-2xl font-bold text-white text-center mb-8">Features Comparison</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-gray-800">
                  <th className="py-4 px-4 text-gray-400">Feature</th>
                  <th className="py-4 px-4 text-center text-gray-400">Free</th>
                  <th className="py-4 px-4 text-center text-cyan-400">Pro</th>
                  <th className="py-4 px-4 text-center text-purple-400">Ultimate</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b border-gray-800/50">
                  <td className="py-3 px-4 text-gray-300">Repository Scans</td>
                  <td className="py-3 px-4 text-center text-gray-400">3 repos</td>
                  <td className="py-3 px-4 text-center text-cyan-400">Unlimited</td>
                  <td className="py-3 px-4 text-center text-purple-400">Unlimited</td>
                </tr>
                <tr className="border-b border-gray-800/50">
                  <td className="py-3 px-4 text-gray-300">Webhook Automations</td>
                  <td className="py-3 px-4 text-center text-gray-400">1</td>
                  <td className="py-3 px-4 text-center text-cyan-400">3</td>
                  <td className="py-3 px-4 text-center text-purple-400">Unlimited</td>
                </tr>
                <tr className="border-b border-gray-800/50">
                  <td className="py-3 px-4 text-gray-300">Secret Patterns</td>
                  <td className="py-3 px-4 text-center text-gray-400">80+</td>
                  <td className="py-3 px-4 text-center text-cyan-400">80+</td>
                  <td className="py-3 px-4 text-center text-purple-400">80+</td>
                </tr>
                <tr className="border-b border-gray-800/50">
                  <td className="py-3 px-4 text-gray-300">Email Alerts</td>
                  <td className="py-3 px-4 text-center"><Check className="h-4 w-4 text-green-400 mx-auto" /></td>
                  <td className="py-3 px-4 text-center"><Check className="h-4 w-4 text-cyan-400 mx-auto" /></td>
                  <td className="py-3 px-4 text-center"><Check className="h-4 w-4 text-purple-400 mx-auto" /></td>
                </tr>
                <tr className="border-b border-gray-800/50">
                  <td className="py-3 px-4 text-gray-300">Scheduled Scans</td>
                  <td className="py-3 px-4 text-center text-gray-600">-</td>
                  <td className="py-3 px-4 text-center"><Check className="h-4 w-4 text-cyan-400 mx-auto" /></td>
                  <td className="py-3 px-4 text-center"><Check className="h-4 w-4 text-purple-400 mx-auto" /></td>
                </tr>
                <tr className="border-b border-gray-800/50">
                  <td className="py-3 px-4 text-gray-300">Priority Support</td>
                  <td className="py-3 px-4 text-center text-gray-600">-</td>
                  <td className="py-3 px-4 text-center text-gray-600">-</td>
                  <td className="py-3 px-4 text-center"><Check className="h-4 w-4 text-purple-400 mx-auto" /></td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* FAQ */}
        <div className="mt-16 max-w-2xl mx-auto text-center">
          <h2 className="text-2xl font-bold text-white mb-6">Frequently Asked Questions</h2>
          <div className="space-y-6 text-left">
            <div>
              <h3 className="text-cyan-400 font-semibold mb-2">Is this a subscription?</h3>
              <p className="text-gray-400">No! All plans are one-time payments. Pay once, use forever.</p>
            </div>
            <div>
              <h3 className="text-cyan-400 font-semibold mb-2">Can I upgrade later?</h3>
              <p className="text-gray-400">Yes, you can upgrade from Free to Pro or Ultimate at any time.</p>
            </div>
            <div>
              <h3 className="text-cyan-400 font-semibold mb-2">Is my payment secure?</h3>
              <p className="text-gray-400">Absolutely. All payments are processed securely through Stripe.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PricingPage;
