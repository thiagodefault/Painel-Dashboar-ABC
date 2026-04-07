import React, { useState } from 'react';
import { useAuth } from '../financeiro/contexts/AuthContext';
import { Lock, Mail, AlertTriangle } from 'lucide-react';

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const [forceChangeView, setForceChangeView] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    
    try {
      const success = await login(email, password);
      if (success) {
        // useAuth inside App.tsx handles the state update
        // We just need to check if we should show the change password view
        // But the redirect happens in App.tsx. 
        // We can check the user object from the context if needed.
      } else {
        setError('E-mail ou senha incorretos. Verifique seus dados.');
      }
    } catch (e: any) {
      setError(e.message || 'Erro ao conectar ao servidor.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
      <div className="bg-white p-10 rounded-[3rem] shadow-2xl max-w-md w-full border border-slate-100">
        <div className="flex flex-col items-center mb-8">
           <div className="w-16 h-16 bg-[#0A1121] rounded-2xl flex items-center justify-center mb-4">
              <Lock className="w-8 h-8 text-[#E30613]" />
           </div>
           <h2 className="text-3xl font-black text-slate-900 tracking-tighter">Painel ABC</h2>
           <p className="text-[10px] uppercase font-bold tracking-[0.2em] text-[#E30613] mt-2">Acesso Restrito</p>
        </div>

        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-100 text-red-600 rounded-2xl flex items-center gap-3 text-xs font-bold">
            <AlertTriangle className="w-4 h-4" /> {error}
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-6">
          <div className="space-y-2">
            <label className="text-[10px] font-black uppercase text-slate-400">E-mail</label>
            <div className="flex items-center gap-3 bg-slate-50 px-4 py-3 border border-slate-200 rounded-2xl focus-within:border-slate-400 transition-colors">
              <Mail className="w-4 h-4 text-slate-400" />
              <input 
                type="email" 
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
                className="w-full bg-transparent font-bold text-sm outline-none"
                placeholder="Seu e-mail cadastrado"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-[10px] font-black uppercase text-slate-400">Senha</label>
            <div className="flex items-center gap-3 bg-slate-50 px-4 py-3 border border-slate-200 rounded-2xl focus-within:border-slate-400 transition-colors">
              <Lock className="w-4 h-4 text-slate-400" />
              <input 
                type="password" 
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
                className="w-full bg-transparent font-bold text-sm outline-none"
                placeholder="*********"
              />
            </div>
          </div>

          <button 
            type="submit" 
            disabled={loading}
            className="w-full bg-[#E30613] hover:bg-black text-white p-4 rounded-2xl font-black text-xs uppercase tracking-widest transition-all shadow-[0_10px_30px_-10px_rgba(227,6,19,0.5)] flex items-center justify-center gap-2"
          >
            {loading ? 'Acessando...' : 'Entrar no Sistema'}
          </button>
        </form>
      </div>
    </div>
  );
};
