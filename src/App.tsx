/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from 'react';
import AestheticHeader from './components/AestheticHeader';
import Dashboard from './components/Dashboard';
import ActiveWorkspace from './components/ActiveWorkspace';
import AddDeadlineModal from './components/AddDeadlineModal';
import AuthPage from './components/AuthPage';
import LandingPage from './components/LandingPage';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Deadline, TaskStatus } from './types';
import { Loader2, AlertCircle, CalendarClock, Calendar, Brain } from 'lucide-react';
import DailyPlanner from './components/DailyPlanner';
import AICoach from './components/AICoach';
import { getApiUrl } from './lib/api';

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}

function AppContent() {
  const { user, token, loading: authLoading, logout } = useAuth();
  
  const [showAuth, setShowAuth] = useState(false);
  const [initialAuthView, setInitialAuthView] = useState<'login' | 'register'>('login');
  
  const [deadlines, setDeadlines] = useState<Deadline[]>([]);
  const [selectedDeadlineId, setSelectedDeadlineId] = useState<string | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [currentView, setCurrentView] = useState<'deadlines' | 'planner' | 'coach'>('deadlines');
  
  // Theme and UI states
  const [isDarkMode, setIsDarkMode] = useState(false);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  // Sync and initialize layout preferences on mount
  useEffect(() => {
    // 1. Set dark mode class on root element
    const savedTheme = localStorage.getItem('momentum-theme');
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const activeDark = savedTheme === 'dark' || (!savedTheme && prefersDark);
    
    setIsDarkMode(activeDark);
    if (activeDark) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, []);

  // Fetch deadlines when auth token is available
  useEffect(() => {
    if (token) {
      fetchDeadlines();
    }
  }, [token]);

  const toggleDarkMode = () => {
    const nextDark = !isDarkMode;
    setIsDarkMode(nextDark);
    if (nextDark) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('momentum-theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('momentum-theme', 'light');
    }
  };

  const fetchDeadlines = async () => {
    try {
      setLoading(true);
      setErrorMsg('');
      const response = await fetch(getApiUrl('/api/deadlines'), {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      const resJson = await response.json();
      
      if (resJson.success) {
        setDeadlines(resJson.data);
      } else {
        throw new Error(resJson.error || 'Failed to fetch deadlines from API');
      }
    } catch (e: any) {
      console.warn("Express API unreachable. Operating in secure client-persistent mode.", e);
      setErrorMsg(e.message || 'Express Server API offline or loading local records. Client operating in hybrid mode.');
      
      // Load from local fallback if available, otherwise start with empty array
      const localDeadlines = localStorage.getItem('momentum-deadlines');
      if (localDeadlines) {
        try {
          setDeadlines(JSON.parse(localDeadlines));
        } catch (jsonErr) {
          console.error("Failed to parse cached local deadlines", jsonErr);
          setDeadlines([]);
        }
      }
    } finally {
      setLoading(false);
    }
  };

  // Persist deadlines locally for hybrid offline-first stability
  const saveToLocalStorage = (updatedDeadlines: Deadline[]) => {
    localStorage.setItem('momentum-deadlines', JSON.stringify(updatedDeadlines));
  };

  // 1. Create Deadline Action
  const handleCreateDeadline = async (formData: {
    title: string;
    description: string;
    dueAt: string;
    category: string;
    urgencyLevel: 'low' | 'medium' | 'high';
    useAIPlan: boolean;
    manualSubTasks: { title: string; durationMinutes: number }[];
    estimatedTimeHours?: number;
    notes?: string;
  }) => {
    try {
      // Create initial payload
      const payload: any = {
        title: formData.title,
        description: formData.description,
        dueAt: formData.dueAt,
        category: formData.category,
        urgencyLevel: formData.urgencyLevel,
        estimatedTimeHours: formData.estimatedTimeHours || 1,
        notes: formData.notes || "",
      };

      if (!formData.useAIPlan) {
        payload.subTasks = formData.manualSubTasks;
      }

      // POST to backend API
      const response = await fetch(getApiUrl('/api/deadlines'), {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });

      const resJson = await response.json();
      if (resJson.success) {
        const createdDeadline = resJson.data;

        // Trigger AI Plan generator if checked
        if (formData.useAIPlan) {
          const aiResponse = await fetch(getApiUrl('/api/ai/action-plan'), {
            method: 'POST',
            headers: { 
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({ deadlineId: createdDeadline.id })
          });
          const aiJson = await aiResponse.json();
          if (aiJson.success) {
            const finalDeadline = aiJson.data;
            const nextDeadlines = [finalDeadline, ...deadlines];
            setDeadlines(nextDeadlines);
            saveToLocalStorage(nextDeadlines);
            return;
          }
        }

        const nextDeadlines = [createdDeadline, ...deadlines];
        setDeadlines(nextDeadlines);
        saveToLocalStorage(nextDeadlines);
      } else {
        throw new Error(resJson.error || 'Server rejected creation request');
      }
    } catch (e: any) {
      console.error("Create Deadline Fallback trigger:", e);
      // Client-side fail-safe fallback
      const mockDeadline: Deadline = {
        id: `deadline-${Date.now()}`,
        userId: user?.uid || 'demo-user',
        title: formData.title,
        description: formData.description,
        dueAt: formData.dueAt,
        category: formData.category,
        urgencyLevel: formData.urgencyLevel,
        isCompleted: false,
        panicModeActive: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        isArchived: false,
        estimatedTimeHours: formData.estimatedTimeHours || 1,
        notes: formData.notes || "",
        subTasks: formData.useAIPlan
          ? [
              {
                id: `task-${Date.now()}-1`,
                title: 'Perform initial research & outline thesis',
                durationMinutes: 20,
                description: 'Write a rough outline mapping your 3 core thesis arguments.',
                status: TaskStatus.UPCOMING,
                order: 1,
                aiDeliverableHint: 'Draft a 3-bulleted structure of the sections.'
              },
              {
                id: `task-${Date.now()}-2`,
                title: 'High-Velocity Focus Draft (Zero Editing)',
                durationMinutes: 40,
                description: 'Commit content to your editor. Avoid correcting typos until the text flows.',
                status: TaskStatus.UPCOMING,
                order: 2,
                aiDeliverableHint: 'Complete 300 words of draft paragraphs.'
              },
              {
                id: `task-${Date.now()}-3`,
                title: 'Polish, Cite, and Submit Project',
                durationMinutes: 15,
                description: 'Double check specifications, format reference lines, and complete the final submission.',
                status: TaskStatus.UPCOMING,
                order: 3,
                aiDeliverableHint: 'Final spellcheck and PDF submission receipt.'
              }
            ]
          : formData.manualSubTasks.map((t, idx) => ({
              id: `task-${Date.now()}-${idx}`,
              title: t.title,
              durationMinutes: t.durationMinutes,
              description: 'Custom Milestone stage.',
              status: TaskStatus.UPCOMING,
              order: idx + 1,
              aiDeliverableHint: 'Complete milestone core deliverables.'
            }))
      };

      mockDeadline.currentSubTaskId = mockDeadline.subTasks[0]?.id;
      const nextDeadlines = [mockDeadline, ...deadlines];
      setDeadlines(nextDeadlines);
      saveToLocalStorage(nextDeadlines);
    }
  };

  // 2. Delete Deadline Action
  const handleDeleteDeadline = async (id: string) => {
    try {
      const response = await fetch(getApiUrl(`/api/deadlines/${id}`), { 
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      const resJson = await response.json();
      if (resJson.success) {
        const nextDeadlines = deadlines.filter(d => d.id !== id);
        setDeadlines(nextDeadlines);
        saveToLocalStorage(nextDeadlines);
        if (selectedDeadlineId === id) setSelectedDeadlineId(null);
      } else {
        throw new Error(resJson.error);
      }
    } catch (e) {
      const nextDeadlines = deadlines.filter(d => d.id !== id);
      setDeadlines(nextDeadlines);
      saveToLocalStorage(nextDeadlines);
      if (selectedDeadlineId === id) setSelectedDeadlineId(null);
    }
  };

  // 3. Update Specific SubTask status (Completed / In Progress)
  const handleUpdateTaskStatus = async (deadlineId: string, subTaskId: string, status: TaskStatus) => {
    try {
      const response = await fetch(getApiUrl(`/api/deadlines/${deadlineId}/tasks/${subTaskId}`), {
        method: 'PUT',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ status })
      });

      const resJson = await response.json();
      if (resJson.success) {
        const nextDeadlines = deadlines.map(d => d.id === deadlineId ? resJson.data : d);
        setDeadlines(nextDeadlines);
        saveToLocalStorage(nextDeadlines);
      } else {
        throw new Error(resJson.error);
      }
    } catch (e) {
      // Local Fallback simulation
      const nextDeadlines = deadlines.map(d => {
        if (d.id !== deadlineId) return d;
        let allDone = true;
        const updatedSubtasks = d.subTasks.map(t => {
          if (t.id === subTaskId) {
            return { ...t, status, completedAt: status === TaskStatus.COMPLETED ? new Date().toISOString() : undefined };
          }
          if (t.status !== TaskStatus.COMPLETED) {
            allDone = false;
          }
          return t;
        });

        if (status !== TaskStatus.COMPLETED) allDone = false;

        const nextCurrentId = status === TaskStatus.COMPLETED && d.currentSubTaskId === subTaskId
          ? updatedSubtasks.filter(t => t.status !== TaskStatus.COMPLETED).sort((a,b) => a.order - b.order)[0]?.id
          : d.currentSubTaskId;

        return {
          ...d,
          subTasks: updatedSubtasks,
          isCompleted: allDone,
          completedAt: allDone ? new Date().toISOString() : undefined,
          currentSubTaskId: nextCurrentId
        };
      });

      setDeadlines(nextDeadlines);
      saveToLocalStorage(nextDeadlines);
    }
  };

  // 4. Select Active SubTask focus within Workspace
  const handleSelectActiveTask = async (deadlineId: string, subTaskId: string) => {
    try {
      const response = await fetch(getApiUrl(`/api/deadlines/${deadlineId}/active-task`), {
        method: 'PUT',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ subTaskId })
      });

      const resJson = await response.json();
      if (resJson.success) {
        const nextDeadlines = deadlines.map(d => d.id === deadlineId ? resJson.data : d);
        setDeadlines(nextDeadlines);
        saveToLocalStorage(nextDeadlines);
      } else {
        throw new Error(resJson.error);
      }
    } catch (e) {
      const nextDeadlines = deadlines.map(d => d.id === deadlineId ? { ...d, currentSubTaskId: subTaskId } : d);
      setDeadlines(nextDeadlines);
      saveToLocalStorage(nextDeadlines);
    }
  };

  // 5. Trigger Panic Rescue Mode (Call Gemini to scrap non-essentials and reform MVP stages)
  const handleTriggerRescue = async (deadlineId: string) => {
    try {
      const response = await fetch(getApiUrl('/api/ai/panic-rescue'), {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ deadlineId })
      });

      const resJson = await response.json();
      if (resJson.success) {
        const finalDeadline = resJson.data.deadline;
        const nextDeadlines = deadlines.map(d => d.id === deadlineId ? finalDeadline : d);
        setDeadlines(nextDeadlines);
        saveToLocalStorage(nextDeadlines);
      } else {
        throw new Error(resJson.error);
      }
    } catch (e) {
      // Local Panic Fallback Simulation
      const nextDeadlines = deadlines.map(d => {
        if (d.id !== deadlineId) return d;
        const panicSubtasks = [
          {
            id: `panic-t-1-${Date.now()}`,
            title: 'SKELETON OUTLINE & INTRO CORE',
            durationMinutes: 15,
            description: 'Write a basic 3-sentence introduction and structure document headings.',
            status: TaskStatus.UPCOMING,
            order: 1,
            aiDeliverableHint: 'Heading skeleton in your writing Notepad editor.'
          },
          {
            id: `panic-t-2-${Date.now()}`,
            title: 'BULLET-DRAFT KEY SECTION ARGUMENTS',
            durationMinutes: 30,
            description: 'Insert raw unedited content under your headings. Expand on key sentences rapidly.',
            status: TaskStatus.UPCOMING,
            order: 2,
            aiDeliverableHint: 'Written draft of at least 250 words total.'
          },
          {
            id: `panic-t-3-${Date.now()}`,
            title: 'EMERGENCY PROOFREAD & SUBMIT',
            durationMinutes: 10,
            description: 'Run basic spellcheck, ensure heading consistency, export, and submit.',
            status: TaskStatus.UPCOMING,
            order: 3,
            aiDeliverableHint: 'The exported final PDF deliverable and submitted proof.'
          }
        ];

        return {
          ...d,
          subTasks: panicSubtasks,
          currentSubTaskId: panicSubtasks[0].id,
          panicModeActive: true,
          urgencyLevel: 'panic' as any
        };
      });

      setDeadlines(nextDeadlines);
      saveToLocalStorage(nextDeadlines);
    }
  };

  // 6. Update Deadline (Edit, Archive, etc.)
  const handleUpdateDeadline = async (id: string, updates: Partial<Deadline>) => {
    try {
      const response = await fetch(getApiUrl(`/api/deadlines/${id}`), {
        method: 'PUT',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(updates)
      });

      const resJson = await response.json();
      if (resJson.success) {
        const nextDeadlines = deadlines.map(d => d.id === id ? resJson.data : d);
        setDeadlines(nextDeadlines);
        saveToLocalStorage(nextDeadlines);
      } else {
        throw new Error(resJson.error || 'Failed to update deadline');
      }
    } catch (e) {
      console.warn("Express API update failed. Saving locally.", e);
      const nextDeadlines = deadlines.map(d => {
        if (d.id === id) {
          return { ...d, ...updates, updatedAt: new Date().toISOString() };
        }
        return d;
      });
      setDeadlines(nextDeadlines);
      saveToLocalStorage(nextDeadlines);
    }
  };

  // Auth loading state
  if (authLoading) {
    return (
      <div className="min-h-screen bg-stone-50 dark:bg-stone-950 flex flex-col items-center justify-center gap-3">
        <Loader2 className="animate-spin text-stone-900 dark:text-white" size={24} />
        <p className="text-xs font-mono text-stone-500 uppercase tracking-widest">BOOTING SECURITY ENGINE...</p>
      </div>
    );
  }

  // Not logged in: Show landing page or auth page
  if (!user) {
    if (showAuth) {
      return (
        <div className="relative min-h-screen bg-white">
          <button 
            onClick={() => setShowAuth(false)}
            className="absolute top-6 left-6 z-50 flex items-center gap-1.5 font-mono text-xs text-stone-500 hover:text-stone-950 cursor-pointer uppercase transition-colors"
          >
            ← Back to product info
          </button>
          <AuthPage initialView={initialAuthView} />
        </div>
      );
    }
    return (
      <LandingPage 
        onGetStarted={(view) => {
          setInitialAuthView(view || 'register');
          setShowAuth(true);
        }} 
      />
    );
  }

  const selectedDeadline = deadlines.find(d => d.id === selectedDeadlineId);

  return (
    <div className="min-h-screen bg-stone-50 dark:bg-stone-950 transition-colors duration-200 flex flex-col text-stone-900 dark:text-stone-100">
      
      {/* Top Brand & Clock Header */}
      <AestheticHeader
        deadlines={deadlines}
        isDarkMode={isDarkMode}
        onToggleDarkMode={toggleDarkMode}
        user={user}
        onLogout={logout}
      />

      {/* Main Application Container */}
      <main className="flex-1 py-8">
        <div className="max-w-7xl mx-auto px-6">
          
          {/* Unreachable Server Banner */}
          {errorMsg && (
            <div className="mb-6 p-4 bg-orange-50 dark:bg-orange-950/20 border border-orange-200 dark:border-orange-900 text-orange-700 dark:text-orange-300 text-xs font-mono flex items-center gap-2.5">
              <AlertCircle size={15} />
              <span>{errorMsg}</span>
            </div>
          )}

          {loading ? (
            <div className="h-64 flex flex-col items-center justify-center gap-3">
              <Loader2 className="animate-spin text-stone-900 dark:text-white" size={24} />
              <p className="text-xs font-mono text-stone-500 uppercase tracking-widest">RETRIEVING SECURE SESSIONS...</p>
            </div>
          ) : selectedDeadline ? (
            <ActiveWorkspace
              deadline={selectedDeadline}
              onBack={() => setSelectedDeadlineId(null)}
              onUpdateTaskStatus={handleUpdateTaskStatus}
              onTriggerRescue={handleTriggerRescue}
              onSelectActiveTask={handleSelectActiveTask}
              onUpdateDeadline={handleUpdateDeadline}
              token={token}
            />
          ) : (
            <div className="space-y-6">
              {/* Tab Selector Switcher */}
              <div className="flex border-b border-stone-200 dark:border-stone-850 gap-6 font-mono text-xs uppercase tracking-wider mb-6">
                <button
                  onClick={() => setCurrentView('deadlines')}
                  className={`pb-3 font-bold border-b-2 transition-all cursor-pointer flex items-center gap-2 ${
                    currentView === 'deadlines'
                      ? 'border-stone-900 text-stone-900 dark:border-white dark:text-white'
                      : 'border-transparent text-stone-400 hover:text-stone-600 dark:hover:text-stone-300'
                  }`}
                >
                  <CalendarClock size={14} />
                  <span>Focus Deadlines</span>
                </button>
                <button
                  onClick={() => setCurrentView('planner')}
                  className={`pb-3 font-bold border-b-2 transition-all cursor-pointer flex items-center gap-2 ${
                    currentView === 'planner'
                      ? 'border-stone-900 text-stone-900 dark:border-white dark:text-white'
                      : 'border-transparent text-stone-400 hover:text-stone-600 dark:hover:text-stone-300'
                  }`}
                >
                  <Calendar size={14} />
                  <span>AI Daily Planner</span>
                </button>
                <button
                  onClick={() => setCurrentView('coach')}
                  className={`pb-3 font-bold border-b-2 transition-all cursor-pointer flex items-center gap-2 ${
                    currentView === 'coach'
                      ? 'border-stone-900 text-stone-900 dark:border-white dark:text-white'
                      : 'border-transparent text-stone-400 hover:text-stone-600 dark:hover:text-stone-300'
                  }`}
                >
                  <Brain size={14} />
                  <span>AI Coach</span>
                </button>
              </div>

              {currentView === 'planner' ? (
                <DailyPlanner token={token} />
              ) : currentView === 'coach' ? (
                <AICoach token={token} />
              ) : (
                <Dashboard
                  deadlines={deadlines}
                  onSelectDeadline={setSelectedDeadlineId}
                  onDeleteDeadline={handleDeleteDeadline}
                  onOpenAddModal={() => setShowAddModal(true)}
                  onUpdateDeadline={handleUpdateDeadline}
                  token={token}
                />
              )}
            </div>
          )}
        </div>
      </main>

      {/* Add New Deadline Modal */}
      {showAddModal && (
        <AddDeadlineModal
          onClose={() => setShowAddModal(false)}
          onSubmit={handleCreateDeadline}
        />
      )}
    </div>
  );
}
