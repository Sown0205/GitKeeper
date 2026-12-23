import { Loader2 } from "lucide-react";

const FullPageStatus = ({ title, children }) => (
  <div className="flex min-h-screen items-center justify-center p-6 text-center" role="status">
    <div>
      <Loader2 className="mx-auto h-8 w-8 animate-spin text-cyan-400 motion-reduce:animate-none" aria-hidden="true" />
      <p className="gk-subtitle mt-5">{title}</p>
      {children && <p className="mt-2 text-gk-haze">{children}</p>}
    </div>
  </div>
);

export default FullPageStatus;
