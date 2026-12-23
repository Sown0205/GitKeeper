import { useEffect } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import FullPageStatus from "@/components/common/FullPageStatus";

const AuthCallback = ({ onAuthSuccess }) => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  useEffect(() => {
    const t = searchParams.get('token');
    if (t) {
      localStorage.setItem('gitkeeper_token', t);
      // Wait for the user, or the dashboard would bounce back to the landing page.
      onAuthSuccess().then(() => navigate('/dashboard', { replace: true }));
    } else {
      navigate('/');
    }
  }, [searchParams, navigate, onAuthSuccess]);

  return <FullPageStatus title="Signing you in" />;
};

export default AuthCallback;
