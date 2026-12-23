import { Navigate } from "react-router-dom";
import FullPageStatus from "@/components/common/FullPageStatus";

const ProtectedRoute = ({ user, loading, children }) => {
  if (loading) {
    return <FullPageStatus title="Loading GitKeeper" />;
  }
  if (!user) {
    return <Navigate to="/" replace />;
  }
  return children;
};

export default ProtectedRoute;
