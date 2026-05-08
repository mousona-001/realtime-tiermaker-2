import React, { createContext, useContext, useEffect, useState } from 'react';
import { insforge } from '../lib/insforge';

type User = {
  id: string;
  email: string;
};

type AuthContextType = {
  user: User | null;
  loading: boolean;
  isAdmin: boolean;
  setUser: React.Dispatch<React.SetStateAction<User | null>>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextType>({
  user: null,
  loading: true,
  isAdmin: false,
  setUser: () => {},
  signOut: async () => {},
});

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    insforge.auth.getCurrentUser().then(({ data, error }: any) => {
      console.log('[AuthContext] getCurrentUser:', data, error);
      if (data?.user) {
        setUser({ id: data.user.id, email: data.user.email });
      }
      setLoading(false);
    });
  }, []);

  const signOut = async () => {
    await insforge.auth.signOut();
    setUser(null);
  };

  const isAdmin = user?.email?.toLowerCase() === 'halogen0330@gmail.com';
  console.log('[AuthContext] user:', user, 'isAdmin:', isAdmin);

  return (
    <AuthContext.Provider value={{ user, loading, isAdmin, setUser, signOut }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
