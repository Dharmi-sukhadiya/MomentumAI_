/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from 'react';
import { ShieldAlert, Timer, Sun, Moon, Clock, LogOut } from 'lucide-react';
import { Deadline } from '../types';

interface HeaderProps {
  deadlines: Deadline[];
  isDarkMode: boolean;
  onToggleDarkMode: () => void;
  user: any;
  onLogout: () => void;
}

export default function AestheticHeader({ deadlines, isDarkMode, onToggleDarkMode, user, onLogout }: HeaderProps) {
  const [time, setTime] = useState(new Date());

  useEffect(() => {
    const interval = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(interval);
  }, []);

  const activeCount = deadlines.filter(d => !d.isCompleted).length;
  const panicCount = deadlines.filter(d => d.panicModeActive && !d.isCompleted).length;

  const formattedTime = time.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  });

  return (
    <header className="border-b border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 transition-colors duration-200">
      <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
        {/* Left: Brand Identity */}
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-none border border-stone-900 dark:border-white bg-stone-900 dark:bg-white flex items-center justify-center text-white dark:text-stone-900 font-bold tracking-tighter">
            M
          </div>
          <div>
            <h1 className="font-display text-lg font-bold tracking-tight text-stone-900 dark:text-stone-50">
              Momentum <span className="font-mono text-xs font-normal border border-stone-300 dark:border-stone-700 px-1.5 py-0.5 ml-1 select-none">AI</span>
            </h1>
            <p className="text-[10px] text-stone-500 font-mono tracking-wider uppercase">The Last-Minute Life Saver</p>
          </div>
        </div>

        {/* Right: Clock & Stats & Toggles */}
        <div className="flex items-center gap-6">
          {/* Live High-Contrast Clock */}
          <div className="hidden sm:flex items-center gap-2 border-r border-stone-200 dark:border-stone-800 pr-6 font-mono text-xs text-stone-600 dark:text-stone-400">
            <Clock size={14} className="text-stone-400" />
            <span>{formattedTime}</span>
            <span className="text-[9px] text-stone-400 dark:text-stone-500 uppercase px-1 py-0.5 border border-stone-200 dark:border-stone-800 rounded-sm bg-stone-50 dark:bg-stone-900">LOCAL</span>
          </div>

          {/* Core Applet Health Metric */}
          <div className="flex items-center gap-4 text-xs font-mono">
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-stone-900 dark:bg-white animate-pulse" />
              <span className="text-stone-600 dark:text-stone-400">
                Active: <strong className="text-stone-950 dark:text-white font-medium">{activeCount}</strong>
              </span>
            </div>
            {panicCount > 0 && (
              <div className="flex items-center gap-1.5 bg-red-50 dark:bg-red-950/20 px-2 py-0.5 border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400">
                <ShieldAlert size={12} className="animate-bounce" />
                <span className="font-bold">RESCUE: {panicCount}</span>
              </div>
            )}
          </div>

          {/* Dark Mode Switcher */}
          <button
            onClick={onToggleDarkMode}
            className="w-8 h-8 flex items-center justify-center text-stone-500 dark:text-stone-400 hover:text-stone-900 dark:hover:text-stone-50 border border-stone-200 dark:border-stone-800 hover:bg-stone-50 dark:hover:bg-stone-800 transition-colors cursor-pointer"
            aria-label="Toggle layout theme"
          >
            {isDarkMode ? <Sun size={15} /> : <Moon size={15} />}
          </button>

          {/* User Profile & Logout */}
          {user && (
            <div className="flex items-center gap-3 border-l border-stone-200 dark:border-stone-800 pl-6">
              <div className="hidden md:flex flex-col items-end">
                <span className="text-xs font-semibold text-stone-900 dark:text-stone-50 max-w-[120px] truncate">
                  {user.displayName || user.email?.split('@')[0]}
                </span>
                <span className="text-[9px] text-stone-400 font-mono tracking-wider uppercase">SECURE SESSION</span>
              </div>
              <button
                onClick={onLogout}
                className="w-8 h-8 flex items-center justify-center text-stone-500 hover:text-red-600 dark:text-stone-400 dark:hover:text-red-400 border border-stone-200 dark:border-stone-800 hover:bg-stone-50 dark:hover:bg-stone-800 transition-colors cursor-pointer"
                title="Sign out of your session"
              >
                <LogOut size={14} />
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
