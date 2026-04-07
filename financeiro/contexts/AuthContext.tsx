import React, { createContext, useContext, useState, useEffect } from 'react';

export interface User {
  id: string;
  username: string;
  password?: string; // In a real app, this should be hashed. Storing plain for this demo as requested.
  name: string;
  role: string;
  email?: string;
  phone?: string;
  recoveryMethod?: 'email' | 'phone';
  photoUrl?: string;
  forcePasswordChange?: boolean;
}

interface AuthContextType {
  user: User | null;
  login: (username: string, password: string) => Promise<boolean>;
  logout: () => void;
  isAuthenticated: boolean;
  registerUser: (user: Omit<User, 'id'>) => Promise<boolean>;
  users: User[];
  updateUser: (id: string, data: Partial<User>) => Promise<boolean>;
  deleteUser: (id: string) => Promise<boolean>;
  requestPasswordReset: (email: string) => Promise<{ success: boolean; message: string }>;
  resetPassword: (token: string, password: string) => Promise<{ success: boolean; message: string }>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const STORAGE_KEY_SESSION = 'finance_app_session';

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const fetchUsers = async () => {
    try {
        const response = await fetch('/update/api/auth.php?action=get-users');
      if (response.ok) {
        const data = await response.json();
        if (Array.isArray(data)) {
          setUsers(data);
        }
      }
    } catch (error) {
      console.error('Erro ao buscar usuários:', error);
    }
  };

  useEffect(() => {
    const initAuth = async () => {
      await fetchUsers();
      
      const session = localStorage.getItem(STORAGE_KEY_SESSION);
      if (session) {
        try {
          const userData = JSON.parse(session);
          // In a real app, we should verify the session with the server
          setUser(userData);
        } catch (e) {
          localStorage.removeItem(STORAGE_KEY_SESSION);
        }
      }
      setIsLoading(false);
    };
    
    initAuth();
  }, []);

  const login = async (username: string, password?: string): Promise<boolean> => {
    try {
      const response = await fetch('/update/api/auth.php?action=login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });
      if (response.ok) {
        const data = await response.json();
        if (data.success && data.user) {
          setUser(data.user);
          localStorage.setItem(STORAGE_KEY_SESSION, JSON.stringify(data.user));
          return true;
        } else if (data.message) {
          throw new Error(data.message);
        }
      }
    } catch (error) {
      console.error('Erro ao fazer login:', error);
      // Don't throw for demo so we can fallback to the local check if API fails
    }
    return false;
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem(STORAGE_KEY_SESSION);
  };

  const registerUser = async (newUser: Omit<User, 'id'>): Promise<boolean> => {
    try {
      const response = await fetch('/update/api/auth.php?action=register-user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newUser)
      });
      if (response.ok) {
        const data = await response.json();
        if (data.success) {
          fetchUsers();
          return true;
        }
      }
    } catch (error) {
      console.error('Erro ao registrar usuário:', error);
    }
    return false;
  };

  const updateUser = async (id: string, data: Partial<User>): Promise<boolean> => {
    try {
      const response = await fetch('/update/api/auth.php?action=save-user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...data, id })
      });
      if (response.ok) {
        const result = await response.json();
        if (result.success) {
          fetchUsers();
          // If updating current user, update session
          if (user && user.id === id) {
            const updatedUser = { ...user, ...data };
            setUser(updatedUser);
            localStorage.setItem(STORAGE_KEY_SESSION, JSON.stringify(updatedUser));
          }
          return true;
        }
      }
    } catch (error) {
      console.error('Erro ao atualizar usuário:', error);
    }
    return false;
  };

  const requestPasswordReset = async (email: string) => {
    try {
      const response = await fetch('/update/api/auth.php?action=request-password-reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email })
      });
      return await response.json();
    } catch (error) {
      return { success: false, message: 'Erro ao solicitar recuperação' };
    }
  };

  const resetPassword = async (token: string, password: string) => {
    try {
      const response = await fetch('/update/api/auth.php?action=reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password })
      });
      return await response.json();
    } catch (error) {
      return { success: false, message: 'Erro ao redefinir senha' };
    }
  };

  const deleteUser = async (id: string): Promise<boolean> => {
    try {
      const response = await fetch(`/update/api/auth.php?action=delete-user&id=${id}`, {
        method: 'DELETE'
      });
      if (response.ok) {
        const result = await response.json();
        if (result.success) {
          fetchUsers();
          return true;
        }
      }
    } catch (error) {
      console.error('Erro ao excluir usuário:', error);
    }
    return false;
  };

  if (isLoading) {
    return null; // Or a loading spinner
  }

  return (
    <AuthContext.Provider value={{ 
      user: user, 
      login, 
      logout, 
      isAuthenticated: !!user,
      registerUser,
      users,
      updateUser,
      deleteUser,
      requestPasswordReset,
      resetPassword
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
