import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { ChevronDown, Shield } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { getPlan } from "@/lib/plans";

const NAV = [
  { to: "/dashboard", label: "Overview", testId: "tab-overview", end: true },
  { to: "/dashboard/repositories", label: "Repositories", testId: "tab-repositories" },
  { to: "/dashboard/scans", label: "Scans", testId: "tab-scans" },
  { to: "/settings", label: "Settings", testId: "settings-nav-btn" },
];

export const Header = ({ user, onLogout }) => {
  const navigate = useNavigate();
  const [confirmingLogout, setConfirmingLogout] = useState(false);

  return (
    <header className="border-b border-gk-line">
      <div className="gk-shell flex flex-wrap items-center gap-x-8 md:h-16 md:flex-nowrap">
        <Link to="/dashboard" className="gk-focus flex h-16 items-center gap-2.5 rounded text-cyan-400">
          <Shield className="h-6 w-6" aria-hidden="true" />
          <span className="font-display text-lg font-extrabold">GitKeeper</span>
        </Link>

        <nav aria-label="Main" className="order-last -mx-3 flex w-[calc(100%+1.5rem)] overflow-x-auto md:order-none md:mx-0 md:h-16 md:w-auto">
          {NAV.map(({ to, label, testId, end }) => (
            <NavLink key={to} to={to} end={end} data-testid={testId} className="gk-app-link">
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <Link to="/pricing" data-testid="user-tier-badge" className="gk-nav-link hidden text-[0.9375rem] sm:inline-flex">
            {getPlan(user.tier).name} plan
          </Link>
          <DropdownMenu>
            <DropdownMenuTrigger className="gk-focus flex min-h-11 items-center gap-2 rounded-md px-2 text-[0.9375rem] text-gk-fog" data-testid="account-menu">
              {user.avatar_url && <img src={user.avatar_url} alt="" className="h-7 w-7 rounded" />}
              <span className="max-w-[9rem] truncate">{user.username}</span>
              <ChevronDown className="h-4 w-4 text-gk-haze" aria-hidden="true" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuItem onSelect={() => navigate("/pricing")} data-testid="pricing-nav-btn">Plans</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => navigate("/about")} data-testid="about-nav-btn">About GitKeeper</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => setConfirmingLogout(true)} data-testid="logout-btn">Log out</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <AlertDialog open={confirmingLogout} onOpenChange={setConfirmingLogout}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Log out of GitKeeper?</AlertDialogTitle>
            <AlertDialogDescription>Webhooks and scheduled scans keep running while you're logged out.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Stay logged in</AlertDialogCancel>
            <AlertDialogAction onClick={onLogout}>Log out</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </header>
  );
};

export default Header;
