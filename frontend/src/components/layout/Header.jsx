import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Shield, Settings, Info, LogOut, CreditCard } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  AlertDialog,
  AlertDialogTrigger,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogAction,
  AlertDialogCancel,
} from "@/components/ui/alert-dialog";

export const Header = ({ user, onLogout }) => {
  const navigate = useNavigate();
  const [logoutDialogOpen, setLogoutDialogOpen] = useState(false);
  
  const tierColors = {
    free: 'bg-gray-500/20 text-gray-400 border-gray-500/50',
    pro: 'bg-cyan-500/20 text-cyan-400 border-cyan-500/50',
    ultimate: 'bg-purple-500/20 text-purple-400 border-purple-500/50'
  };
  
  return (
    <header className="bg-black/90 border-b border-cyan-400/30 backdrop-blur-sm sticky top-0 z-50">
      <div className="container mx-auto px-20 py-4">
        <div className="flex justify-between items-center">
          <div className="flex items-center gap-3 cursor-pointer" onClick={() => navigate('/dashboard')}>
            <Shield className="h-8 w-8 text-cyan-400" />
            <span className="text-xl font-bold text-cyan-400">GitKeeper</span>
            <Badge className="bg-green-400/20 text-green-400 border-green-400/50 text-xs">Online</Badge>
          </div>
          <div className="flex items-center gap-4">
            <Badge 
              className={`${tierColors[user.tier] || tierColors.free} cursor-pointer`}
              onClick={() => navigate('/pricing')}
              data-testid="user-tier-badge"
            >
              {user.tier?.toUpperCase() || 'FREE'}
            </Badge>
            <Button variant="ghost" size="sm" onClick={() => navigate('/pricing')} className="text-gray-500 hover:text-cyan-400" data-testid="pricing-nav-btn">
              <CreditCard className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="sm" onClick={() => navigate('/settings')} className="text-gray-500 hover:text-cyan-400" data-testid="settings-nav-btn">
              <Settings className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="sm" onClick={() => navigate('/about')} className="text-gray-500 hover:text-cyan-400" data-testid="about-nav-btn">
              <Info className="h-4 w-4" />
            </Button>
            <img src={user.avatar_url} alt={user.username} className="h-8 w-8 rounded border-2 border-cyan-400/50" />
            <span className="text-cyan-400">@{user.username}</span>
            <AlertDialog open={logoutDialogOpen} onOpenChange={setLogoutDialogOpen}>
              <AlertDialogTrigger asChild>
                <Button variant="ghost" size="sm" onClick={() => setLogoutDialogOpen(true)} className="text-gray-500 hover:text-red-400" data-testid="logout-btn">
                  <LogOut className="h-4 w-4" />
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Logout?</AlertDialogTitle>
                  <AlertDialogDescription>Are you sure you want to logout? You will be redirected to the login page.</AlertDialogDescription>
                </AlertDialogHeader>
                <div className="flex gap-2 mt-4 justify-end">
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction onClick={() => { setLogoutDialogOpen(false); onLogout(); }}>
                    Logout
                  </AlertDialogAction>
                </div>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </div>
      </div>
    </header>
  );
};

export default Header;
