import { useEffect, useState, useCallback } from "react";
import api from "@/lib/api";

export const useAuth = () => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  
  const checkAuth = useCallback(async () => {
    const token = localStorage.getItem('gitkeeper_token');
    if (!token) { 
      setLoading(false); 
      return; 
    }
    try {
      const response = await api.get('/auth/me');
      setUser(response.data);
    } catch { 
      localStorage.removeItem('gitkeeper_token'); 
    }
    finally { 
      setLoading(false); 
    }
  }, []);
  
  useEffect(() => { 
    checkAuth(); 
  }, [checkAuth]);
  
  const login = async () => { 
    const r = await api.get('/auth/github'); 
    window.location.href = r.data.auth_url; 
  };
  
  const logout = () => { 
    localStorage.removeItem('gitkeeper_token'); 
    setUser(null); 
  };
  
  // Stable, because PaymentSuccess polls in an effect that depends on it.
  const refreshUser = useCallback(async () => {
    try {
      const response = await api.get('/auth/me');
      setUser(response.data);
    } catch (e) {
      console.error('Failed to refresh user', e);
    }
  }, []);
  
  return { user, loading, login, logout, checkAuth, refreshUser };
};

export default useAuth;
