/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, FormEvent } from 'react';
import { useAuth } from '../context/AuthContext';
import { Sparkles, Loader2, ArrowRight, KeyRound, Mail, UserPlus, LogIn } from 'lucide-react';

type AuthView = 'login' | 'register' | 'forgot-password';

interface AuthPageProps {
  initialView?: 'login' | 'register';
}

export default function AuthPage({ initialView = 'login' }: AuthPageProps) {
  const { loginWithGoogle, loginWithEmail, registerWithEmail, forgotPassword } = useAuth();
  
  const [view, setView] = useState<AuthView>(initialView);
  
  // Inputs
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  
  // States
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  const clearMessages = () => {
    setErrorMsg('');
    setInfoMsg('');
  };

  const handleGoogleSignIn = async () => {
    clearMessages();
    try {
      setLoading(true);
      await loginWithGoogle();
    } catch (e: any) {
      setErrorMsg(e.message || 'Google Login failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    clearMessages();
    
    if (!email.trim()) {
      setErrorMsg('Email address is required.');
      return;
    }

    try {
      setLoading(true);

      if (view === 'login') {
        if (!password) {
          setErrorMsg('Password is required.');
          setLoading(false);
          return;
        }
        await loginWithEmail(email, password);
      } else if (view === 'register') {
        if (!name.trim()) {
          setErrorMsg('Name is required.');
          setLoading(false);
          return;
        }
        if (!password || password.length < 6) {
          setErrorMsg('Password must be at least 6 characters.');
          setLoading(false);
          return;
        }
        await registerWithEmail(email, password, name);
      } else if (view === 'forgot-password') {
        await forgotPassword(email);
        setInfoMsg('Password reset link sent! Check your inbox.');
      }
    } catch (e: any) {
      setErrorMsg(e.message || 'Authentication request failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-stone-50 dark:bg-stone-950 flex flex-col justify-center py-12 sm:px-6 lg:px-8 font-sans text-stone-900 dark:text-stone-100 transition-colors duration-200">
      
      {/* Brand Launcher Top Header */}
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center space-y-3">
        <div className="mx-auto w-10 h-10 rounded-none border border-stone-900 dark:border-white bg-stone-900 dark:bg-white flex items-center justify-center text-white dark:text-stone-900 font-bold tracking-tighter text-xl">
          M
        </div>
        <div>
          <h2 className="font-display font-bold text-2xl tracking-tight text-stone-900 dark:text-stone-50">
            Momentum AI
          </h2>
          <p className="text-xs text-stone-500 font-mono tracking-wider uppercase mt-1">
            Sign in to start your high-velocity work companion
          </p>
        </div>
      </div>

      {/* Main Auth Form Container */}
      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white dark:bg-stone-900 py-8 px-6 border border-stone-200 dark:border-stone-850 sm:px-10 transition-colors shadow-sm">
          
          {errorMsg && (
            <div className="mb-5 p-3 bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 text-xs font-mono">
              [ERROR]: {errorMsg}
            </div>
          )}

          {infoMsg && (
            <div className="mb-5 p-3 bg-stone-50 dark:bg-stone-950/40 border border-stone-200 dark:border-stone-800 text-stone-800 dark:text-stone-200 text-xs font-mono">
              [INFO]: {infoMsg}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            
            {/* View-specific Fields */}
            {view === 'register' && (
              <div className="space-y-1.5">
                <label className="text-xs font-mono font-medium text-stone-600 dark:text-stone-400 uppercase tracking-wide">
                  Full Name
                </label>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-stone-400">
                    <UserPlus size={14} />
                  </span>
                  <input
                    type="text"
                    value={name}
                    onChange={e => setName(e.target.value)}
                    placeholder="Dharmi Sukhadiya"
                    required
                    className="w-full pl-9 pr-3 py-2 border border-stone-300 dark:border-stone-800 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-50 text-sm focus:outline-none focus:border-stone-900 dark:focus:border-stone-100 transition-all font-sans"
                  />
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-xs font-mono font-medium text-stone-600 dark:text-stone-400 uppercase tracking-wide">
                Email Address
              </label>
              <div className="relative">
                <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-stone-400">
                  <Mail size={14} />
                </span>
                <input
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="name@domain.com"
                  required
                  className="w-full pl-9 pr-3 py-2 border border-stone-300 dark:border-stone-800 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-50 text-sm focus:outline-none focus:border-stone-900 dark:focus:border-stone-100 transition-all font-mono"
                />
              </div>
            </div>

            {view !== 'forgot-password' && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-mono font-medium text-stone-600 dark:text-stone-400 uppercase tracking-wide">
                    Password
                  </label>
                  {view === 'login' && (
                    <button
                      type="button"
                      onClick={() => { setView('forgot-password'); clearMessages(); }}
                      className="text-[10px] font-mono text-stone-500 hover:text-stone-900 dark:hover:text-stone-200 transition-colors"
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-stone-400">
                    <KeyRound size={14} />
                  </span>
                  <input
                    type="password"
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    placeholder="••••••••"
                    required
                    className="w-full pl-9 pr-3 py-2 border border-stone-300 dark:border-stone-800 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-50 text-sm focus:outline-none focus:border-stone-900 dark:focus:border-stone-100 transition-all"
                  />
                </div>
              </div>
            )}

            {/* Submit Action Button */}
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2 border border-stone-950 bg-stone-950 text-white dark:border-white dark:bg-white dark:text-stone-950 hover:opacity-90 flex items-center justify-center gap-2 text-xs font-mono uppercase tracking-wider transition-all disabled:opacity-50 cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 size={13} className="animate-spin" />
                  AUTHENTICATING...
                </>
              ) : view === 'login' ? (
                <>
                  <LogIn size={13} />
                  SIGN IN TO WORKSPACE
                </>
              ) : view === 'register' ? (
                <>
                  <UserPlus size={13} />
                  CREATE ACCOUNT
                </>
              ) : (
                <>
                  SEND RESET LINK
                </>
              )}
            </button>
          </form>

          {/* Social Sign-in Divider */}
          {view !== 'forgot-password' && (
            <div className="mt-6 space-y-6">
              <div className="relative flex items-center justify-center">
                <div className="absolute inset-x-0 h-px bg-stone-200 dark:bg-stone-800" />
                <span className="relative bg-white dark:bg-stone-900 px-4 text-[10px] font-mono text-stone-400 uppercase tracking-widest">
                  OR USE THIRD-PARTY
                </span>
              </div>

              {/* Google Button */}
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={loading}
                className="w-full py-2 border border-stone-200 dark:border-stone-800 bg-stone-50 hover:bg-stone-100 dark:bg-stone-950/20 dark:hover:bg-stone-850/60 transition-all text-xs font-mono text-stone-700 dark:text-stone-300 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24">
                  <path
                    fill="currentColor"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="currentColor"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="currentColor"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l3.66-2.85z"
                  />
                  <path
                    fill="currentColor"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.85c.87-2.6 3.3-4.53 6.16-4.53z"
                  />
                </svg>
                CONTINUE WITH GOOGLE
              </button>
            </div>
          )}

          {/* Bottom Switcher */}
          <div className="mt-6 text-center">
            {view === 'login' ? (
              <p className="text-xs text-stone-500 font-sans">
                Don't have an account?{' '}
                <button
                  type="button"
                  onClick={() => { setView('register'); clearMessages(); }}
                  className="font-mono text-[11px] font-semibold text-stone-900 dark:text-stone-100 hover:underline cursor-pointer"
                >
                  Create one now
                </button>
              </p>
            ) : view === 'register' ? (
              <p className="text-xs text-stone-500 font-sans">
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => { setView('login'); clearMessages(); }}
                  className="font-mono text-[11px] font-semibold text-stone-900 dark:text-stone-100 hover:underline cursor-pointer"
                >
                  Sign in
                </button>
              </p>
            ) : (
              <button
                type="button"
                onClick={() => { setView('login'); clearMessages(); }}
                className="font-mono text-[11px] text-stone-600 dark:text-stone-400 hover:text-stone-950 dark:hover:text-white flex items-center justify-center gap-1.5 mx-auto transition-colors cursor-pointer"
              >
                ← Back to login
              </button>
            )}
          </div>

        </div>
      </div>
    </div>
  );
}
