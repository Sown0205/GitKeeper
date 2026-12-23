import { Loader2 } from "lucide-react";
import Header from "@/components/layout/Header";

export const Loading = ({ children = "Loading" }) => (
  <div className="flex items-center gap-3 py-24 text-gk-haze" role="status">
    <Loader2 className="h-5 w-5 animate-spin text-cyan-400 motion-reduce:animate-none" aria-hidden="true" />
    {children}
  </div>
);

export const LoadError = ({ children, onRetry }) => (
  <div className="py-24" role="alert">
    <p className="gk-subtitle">{children}</p>
    <button type="button" onClick={onRetry} className="gk-button gk-button-quiet gk-button-small mt-5">Try again</button>
  </div>
);

/** Frame for every signed-in page. */
const AppPage = ({ user, onLogout, children }) => (
  <div className="min-h-screen">
    <Header user={user} onLogout={onLogout} />
    <main className="gk-shell pb-24 pt-9 sm:pt-12">{children}</main>
  </div>
);

export default AppPage;
