import { Link } from "react-router-dom";
import { Shield } from "lucide-react";
import AboutContent from "@/components/common/AboutContent";
import PublicFooter from "@/components/layout/PublicFooter";

const PublicAboutPage = () => (
  <div className="min-h-screen">
    <header className="gk-shell flex h-20 items-center justify-between gap-4">
      <Link to="/" className="gk-focus flex items-center gap-2.5 rounded text-cyan-400">
        <Shield className="h-7 w-7" aria-hidden="true" />
        <span className="font-display text-xl font-extrabold">GitKeeper</span>
      </Link>
      <Link to="/" className="gk-button gk-button-quiet">Home</Link>
    </header>
    <main className="gk-shell pb-16 pt-12 sm:pt-20"><AboutContent /></main>
    <PublicFooter />
  </div>
);

export default PublicAboutPage;
