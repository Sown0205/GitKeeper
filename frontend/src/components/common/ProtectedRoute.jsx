import { Navigate } from "react-router-dom";
import { Terminal } from "lucide-react";

const ProtectedRoute = ({ user, loading, children }) => {
  if (loading) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <Terminal className="h-12 w-12 animate-pulse text-cyan-400" />
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/" replace />;
  }
  return children;
};

export default ProtectedRoute;
