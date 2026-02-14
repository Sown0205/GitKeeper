import { useEffect } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { Terminal } from "lucide-react";

const AuthCallback = ({ onAuthSuccess }) => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  useEffect(() => {
    const t = searchParams.get('token');
    if (t) {
      localStorage.setItem('gitkeeper_token', t);
      onAuthSuccess();
      navigate('/dashboard');
    } else {
      navigate('/');
    }
  }, [searchParams, navigate, onAuthSuccess]);

  return (
    <div className="min-h-screen bg-black flex items-center justify-center">
      <Terminal className="h-12 w-12 animate-pulse text-cyan-400" />
    </div>
  );
};

export default AuthCallback;
