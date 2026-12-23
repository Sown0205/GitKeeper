import { useState } from "react";
import { Navigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import api from "@/lib/api";
import AppPage from "@/components/layout/AppPage";
import PlanTable from "@/components/common/PlanTable";
import { PLANS, getPlan } from "@/lib/plans";

const QUESTIONS = [
  { question: "Is this a subscription?", answer: "No. You pay once and keep the plan." },
  { question: "Can I upgrade later?", answer: "Yes. You can move from Free to Pro or Ultimate at any time." },
  { question: "How are payments handled?", answer: "Checkout happens on Stripe." },
];

const PricingPage = ({ user, onLogout }) => {
  const [searchParams] = useSearchParams();
  const [opening, setOpening] = useState(null);
  const sessionId = searchParams.get("session_id");

  if (sessionId) return <Navigate to={`/payment/success?session_id=${encodeURIComponent(sessionId)}`} replace />;

  const upgrade = async (tier) => {
    setOpening(tier);
    try {
      const { data } = await api.post("/payments/checkout", { tier, origin_url: window.location.origin });
      window.location.href = data.checkout_url;
    } catch (e) {
      toast.error(e.response?.data?.detail || "Couldn't open checkout. Try again.");
      setOpening(null);
    }
  };

  const current = getPlan(user.tier);
  const rank = (plan) => PLANS.indexOf(plan);

  const renderAction = (plan) => {
    if (plan === current) {
      return <span className="flex min-h-10 items-center font-semibold text-cyan-400" data-testid="current-tier-indicator">Your plan</span>;
    }
    if (rank(plan) < rank(current)) {
      return <span className="flex min-h-10 items-center text-[0.9375rem] text-gk-haze">Included in yours</span>;
    }
    return (
      <button
        type="button"
        onClick={() => upgrade(plan.id)}
        disabled={opening !== null}
        data-testid={`${plan.id}-upgrade-btn`}
        className={`gk-button gk-button-small ${rank(plan) === rank(current) + 1 ? "gk-button-primary" : "gk-button-quiet"}`}
      >
        {opening === plan.id ? "Opening checkout…" : `Upgrade to ${plan.name}`}
      </button>
    );
  };

  return (
    <AppPage user={user} onLogout={onLogout}>
      <h1 className="gk-title">Plans</h1>
      <p className="mb-12 mt-3 text-gk-haze">Every plan scans with the same patterns. Paid plans raise the limits.</p>
      <PlanTable renderAction={renderAction} />

      <section className="mt-20 grid gap-x-16 gap-y-6 lg:grid-cols-[18rem_minmax(0,1fr)]">
        <h2 className="gk-subtitle">Before you pay</h2>
        <dl className="max-w-2xl space-y-6">
          {QUESTIONS.map(({ question, answer }) => (
            <div key={question}>
              <dt className="font-semibold">{question}</dt>
              <dd className="mt-1 text-gk-haze">{answer}</dd>
            </div>
          ))}
        </dl>
      </section>
    </AppPage>
  );
};

export default PricingPage;
