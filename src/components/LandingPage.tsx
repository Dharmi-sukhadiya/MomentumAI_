/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  ArrowRight, 
  Sparkles, 
  Calendar, 
  Clock, 
  Brain, 
  CheckCircle, 
  AlertTriangle, 
  Play, 
  ArrowUpRight, 
  ChevronDown, 
  Zap, 
  Activity, 
  Layers, 
  ShieldCheck, 
  Award,
  Globe,
  Plus,
  Compass,
  Check,
  Cpu,
  Monitor
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface LandingPageProps {
  onGetStarted: (view?: 'login' | 'register') => void;
}

export default function LandingPage({ onGetStarted }: LandingPageProps) {
  // --- States for the interactive widgets ---
  
  // FAQs
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  // AI Goal Simulator Input
  const [simulatedGoal, setSimulatedGoal] = useState('Finish Chemistry Lab Report');
  const [isSimulating, setIsSimulating] = useState(false);
  const [simulationStep, setSimulationStep] = useState(0);
  const [simulationResult, setSimulationResult] = useState<any | null>(null);

  // Interactive Live Dashboard State
  const [dashboardDemoScore, setDashboardDemoScore] = useState(82);
  const [dashboardDemoPanic, setDashboardDemoPanic] = useState(false);
  const [dashboardTasks, setDashboardTasks] = useState([
    { id: 1, title: 'Map DB schemas for migration', completed: false, hours: 2, priority: 'high' },
    { id: 2, title: 'Review API rate limitations', completed: true, hours: 1, priority: 'medium' },
    { id: 3, title: 'Draft production deploy checklist', completed: false, hours: 3, priority: 'high' }
  ]);

  // Demo clocks
  const [utcTime, setUtcTime] = useState('');

  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      setUtcTime(now.toISOString().substring(11, 19) + ' UTC');
    };
    updateClock();
    const interval = setInterval(updateClock, 1000);
    return () => clearInterval(interval);
  }, []);

  // Preset ideas for the AI Plan simulator
  const presetIdeas = [
    'Chemistry Lab Report',
    'Revamp Landing Page SaaS Layout',
    'Study for Finals Exams week',
    'Prepare Board Deck Presentation'
  ];

  // Run AI Goal Simulation
  const handleRunSimulation = () => {
    if (isSimulating) return;
    setIsSimulating(true);
    setSimulationResult(null);
    setSimulationStep(0);

    const steps = [
      'Deconstructing scope parameters...',
      'Assessing cognitive load & velocity vectors...',
      'Mapping priority sprints and checkpoints...',
      'Optimizing deep work schedules...'
    ];

    let currentStep = 0;
    const interval = setInterval(() => {
      currentStep++;
      if (currentStep < steps.length) {
        setSimulationStep(currentStep);
      } else {
        clearInterval(interval);
        
        // Generate simulated plan
        setSimulationResult({
          title: simulatedGoal || 'Project Milestones Plan',
          score: Math.floor(Math.random() * 20) + 75,
          subtasks: [
            { id: 'sim-1', title: 'Phase 1: Aggregate references & core specifications', time: '1.5 hrs', difficulty: 'Easy' },
            { id: 'sim-2', title: 'Phase 2: Draft executive outline and data visualizations', time: '3.0 hrs', difficulty: 'Hard' },
            { id: 'sim-3', title: 'Phase 3: Refine parameters & audit with AI Coach', time: '1.0 hrs', difficulty: 'Medium' }
          ]
        });
        setIsSimulating(false);
      }
    }, 850);
  };

  // Run initial simulation on load so the box isn't empty
  useEffect(() => {
    handleRunSimulation();
  }, []);

  // Complete a task in the interactive preview workspace
  const toggleDashboardTask = (id: number) => {
    const updated = dashboardTasks.map(t => {
      if (t.id === id) {
        return { ...t, completed: !t.completed };
      }
      return t;
    });
    setDashboardTasks(updated);

    // Dynamic score calculations based on completed tasks
    const completedCount = updated.filter(t => t.completed).length;
    const baseScore = 70;
    const nextScore = baseScore + Math.round((completedCount / updated.length) * 25) - (dashboardDemoPanic ? 10 : 0);
    setDashboardDemoScore(nextScore);
  };

  const toggleDemoPanic = () => {
    const nextPanic = !dashboardDemoPanic;
    setDashboardDemoPanic(nextPanic);
    // Overdue or panic decreases productivity score in simulation
    setDashboardDemoScore(prev => nextPanic ? prev - 12 : prev + 12);
  };

  // FAQS Data
  const faqs = [
    {
      q: "How does the AI dynamic scheduling system function?",
      a: "Momentum's scheduling engine doesn't just list tasks—it breaks them down. It analyzes the raw deadlines, evaluates task urgency, measures your current weekly workload, and programmatically allocates optimized time blocks for deep focus while balancing cognitive depletion thresholds."
    },
    {
      q: "What is the 'Panic Sprint Rescue Mode'?",
      a: "If a crucial milestone is close to slipping, Panic Sprint Rescue takes over. It stops long-range planning and restructures your immediate focus path. It deploys simplified high-impact subtasks and provides strict visual countdowns, helping you pull through crunch hours systematically."
    },
    {
      q: "Can I use the app offline or in a bad connection?",
      a: "Absolutely. Momentum uses a hybrid data-architecture. When the Express database API is accessible, it synchronizes securely with the cloud. If you are offline, it switches immediately to a local client-persistent state engine so you never lose focus logs."
    },
    {
      q: "How does the AI Coach help with performance audits?",
      a: "The AI Coach runs automated analysis on your finished sprints and weekly completion rates. It drafts deep metrics charts, warns you about cognitive overload risks, and compiles direct suggestions to improve your study or work schedules."
    }
  ];

  return (
    <div className="min-h-screen bg-white text-stone-900 font-sans selection:bg-amber-100 selection:text-amber-900">
      
      {/* 1. Header Navigation */}
      <header className="sticky top-0 z-50 bg-white/95 border-b border-stone-100 backdrop-blur-sm px-6 py-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 bg-stone-900 flex items-center justify-center text-white font-mono font-bold tracking-tighter text-base">
              M
            </div>
            <div className="flex flex-col">
              <span className="font-sans font-bold text-sm tracking-tight text-stone-900">MOMENTUM AI</span>
              <span className="font-mono text-[9px] uppercase tracking-wider text-amber-600 font-bold">DEEP WORK ENGINE</span>
            </div>
          </div>

          {/* Links - Desktop Only */}
          <nav className="hidden md:flex items-center gap-8 font-mono text-xs uppercase tracking-wider text-stone-500">
            <a href="#interactive-sandbox" className="hover:text-stone-900 transition-colors">Interactive Demo</a>
            <a href="#ai-plan-generator" className="hover:text-stone-900 transition-colors">Plan Builder</a>
            <a href="#core-features" className="hover:text-stone-900 transition-colors">Workspace Pillars</a>
            <a href="#faqs" className="hover:text-stone-900 transition-colors">FAQs</a>
          </nav>

          <div className="flex items-center gap-4">
            <button 
              onClick={() => onGetStarted('login')}
              className="text-xs font-mono font-bold tracking-wider uppercase text-stone-600 hover:text-stone-900 transition-colors px-3 py-1.5 cursor-pointer"
            >
              Sign In
            </button>
            <button 
              onClick={() => onGetStarted('register')}
              className="bg-stone-900 text-white text-xs font-mono font-bold tracking-wider uppercase px-4 py-2.5 rounded hover:bg-stone-800 transition-colors shadow-sm cursor-pointer"
            >
              Get Started Free
            </button>
          </div>
        </div>
      </header>

      {/* 2. Brand Hero Section */}
      <section className="relative py-24 lg:py-32 overflow-hidden border-b border-stone-100">
        <div className="max-w-4xl mx-auto px-6 text-center space-y-8 relative z-10">
          
          {/* Tagline Badge */}
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-amber-50 border border-amber-200/50 rounded-full">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
            <span className="text-[10px] font-mono font-semibold tracking-wider text-amber-800 uppercase">
              COGNITIVE SCHEDULING INTERACTIVE PLATFORM
            </span>
          </div>

          {/* Majestic Hero Typography */}
          <h1 className="font-sans font-medium text-4xl sm:text-5xl lg:text-6xl tracking-tight text-stone-950 leading-[1.08]">
            Focus, structured. <br />
            <span className="font-sans italic font-normal text-stone-400">Milestones, conquered.</span>
          </h1>

          {/* Balanced Supporting Text */}
          <p className="max-w-2xl mx-auto text-stone-500 text-sm sm:text-base leading-relaxed">
            The high-velocity planner that combines real-time deadline monitoring, AI cognitive-energy scheduling, and emergency crisis intervention systems. Engineered for deep creators, academic high-achievers, and technical product builders.
          </p>

          {/* Primary & Secondary Hero CTAs */}
          <div className="pt-4 flex flex-col sm:flex-row items-center justify-center gap-4">
            <button
              onClick={() => onGetStarted('register')}
              className="w-full sm:w-auto bg-stone-900 text-white font-mono text-xs font-bold uppercase tracking-wider py-4 px-8 rounded flex items-center justify-center gap-2 hover:bg-stone-800 transition-all cursor-pointer shadow-md"
            >
              <span>Initialize Workspace</span>
              <ArrowRight size={14} />
            </button>
            <a
              href="#interactive-sandbox"
              className="w-full sm:w-auto border border-stone-200 text-stone-700 font-mono text-xs font-bold uppercase tracking-wider py-4 px-8 rounded flex items-center justify-center gap-2 hover:bg-stone-50 transition-all"
            >
              <span>Launch Live Preview</span>
              <Play size={12} className="text-stone-400" />
            </a>
          </div>

          {/* Minimal Meta Indicator Block */}
          <div className="pt-8 flex justify-center items-center gap-8 font-mono text-[10px] text-stone-400 uppercase tracking-widest">
            <div className="flex items-center gap-1.5">
              <ShieldCheck size={14} className="text-stone-300" />
              <span>Offline-First State Sync</span>
            </div>
            <div className="hidden sm:block text-stone-200">|</div>
            <div className="flex items-center gap-1.5">
              <Layers size={14} className="text-stone-300" />
              <span>AI Priority Audits</span>
            </div>
            <div className="hidden sm:block text-stone-200">|</div>
            <div className="flex items-center gap-1.5 animate-pulse">
              <Activity size={14} className="text-amber-500" />
              <span>System: Active</span>
            </div>
          </div>

        </div>

        {/* Handcrafted Visual Accent Lines behind Hero */}
        <div className="absolute inset-0 z-0 pointer-events-none opacity-[0.15]">
          <div className="absolute top-1/2 left-0 right-0 h-px bg-stone-300" />
          <div className="absolute top-1/4 left-1/4 bottom-0 w-px bg-stone-300" />
          <div className="absolute top-1/4 right-1/4 bottom-0 w-px bg-stone-300" />
        </div>
      </section>

      {/* 3. Interactive Sandbox Workspace Mockup */}
      <section id="interactive-sandbox" className="py-24 bg-stone-50/50 border-b border-stone-100">
        <div className="max-w-7xl mx-auto px-6 space-y-12">
          
          <div className="text-center space-y-3">
            <span className="text-[10px] font-mono tracking-widest text-stone-400 uppercase">Interactive Workspace Preview</span>
            <h2 className="font-sans font-medium text-2xl sm:text-3xl tracking-tight text-stone-900">
              The Interface of Real Momentum
            </h2>
            <p className="max-w-xl mx-auto text-xs sm:text-sm text-stone-500">
              Click elements below to simulate live schedule block interactions, toggle task completions, and test the integrated priority alarms.
            </p>
          </div>

          {/* Interactive Mockup Panel */}
          <div className="max-w-4xl mx-auto bg-white border border-stone-200 rounded-xl overflow-hidden shadow-sm">
            
            {/* Window Top Controls */}
            <div className="border-b border-stone-100 bg-stone-50 px-4 py-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-stone-200 inline-block" />
                <span className="w-3 h-3 rounded-full bg-stone-200 inline-block" />
                <span className="w-3 h-3 rounded-full bg-stone-200 inline-block" />
              </div>
              <div className="font-mono text-[10px] text-stone-400 uppercase tracking-widest flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block animate-pulse" />
                <span>SECURE PREVIEW ENGINE</span>
              </div>
              <div className="font-mono text-[10px] text-stone-400">
                {utcTime}
              </div>
            </div>

            {/* Simulated Workspace Layout */}
            <div className="grid grid-cols-1 md:grid-cols-12">
              
              {/* Left sidebar info blocks */}
              <div className="md:col-span-4 border-r border-stone-100 p-6 bg-stone-50/40 space-y-6">
                
                {/* Metric tracking score circle */}
                <div className="p-4 bg-white border border-stone-150 rounded-lg text-center space-y-2 relative overflow-hidden">
                  <div className="flex items-center justify-between font-mono text-[9px] text-stone-400 uppercase tracking-wider">
                    <span>COGNITIVE FLOW RATE</span>
                    <Zap size={11} className="text-amber-500 animate-pulse" />
                  </div>
                  <div className="py-2">
                    <span className="text-4xl font-sans font-bold text-stone-950">
                      {dashboardDemoScore}
                    </span>
                    <span className="text-xs text-stone-400 font-mono">/100</span>
                  </div>
                  <div className="text-[10px] font-mono text-stone-500 leading-snug">
                    {dashboardDemoScore >= 85 ? (
                      <span className="text-emerald-600 font-bold">● HYPER-FOCUS OPTIMAL</span>
                    ) : dashboardDemoScore >= 70 ? (
                      <span className="text-stone-700 font-bold">● ACTIVE ENGAGEMENT</span>
                    ) : (
                      <span className="text-red-500 font-bold">● SYSTEM FRICITON HIGH</span>
                    )}
                  </div>
                </div>

                {/* Simulated Panic Switcher */}
                <div className="p-4 border border-stone-150 rounded-lg space-y-3 bg-white">
                  <div className="flex items-center gap-1.5 font-mono text-[9px] text-stone-400 uppercase font-bold">
                    <AlertTriangle size={12} className="text-orange-500" />
                    <span>EMERGENCY DISPATCH</span>
                  </div>
                  <p className="text-[10px] text-stone-500 leading-snug">
                    Toggle panic mode to re-sequence task priority queues immediately.
                  </p>
                  <button 
                    onClick={toggleDemoPanic}
                    className={`w-full py-2 border rounded font-mono text-[10px] tracking-wider uppercase transition-all duration-200 cursor-pointer ${
                      dashboardDemoPanic 
                        ? 'bg-red-50 text-red-600 border-red-200 font-bold animate-pulse' 
                        : 'bg-stone-900 text-white border-stone-900 hover:bg-stone-800'
                    }`}
                  >
                    {dashboardDemoPanic ? 'RESCUE ENGINE RUNNING' : 'ACTIVATE PANIC RESCUE'}
                  </button>
                </div>

              </div>

              {/* Main active work agenda panel */}
              <div className="md:col-span-8 p-6 space-y-6">
                
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <span className="text-[9px] font-mono text-stone-400 uppercase tracking-wider">WORKSPACE EXECUTION AGENDA</span>
                    <h3 className="text-xs font-mono uppercase tracking-wider font-bold text-stone-950">Focus Sprint Deadlines</h3>
                  </div>
                  <span className="text-[9px] font-mono text-stone-400 uppercase bg-stone-100 px-2 py-0.5">ESTIMATED ESTIMATES</span>
                </div>

                {/* Simulated task items */}
                <div className="space-y-3">
                  {dashboardTasks.map(t => (
                    <div 
                      key={t.id} 
                      onClick={() => toggleDashboardTask(t.id)}
                      className={`p-3.5 border rounded-lg flex items-center justify-between hover:border-stone-400 cursor-pointer select-none transition-all duration-150 ${
                        t.completed 
                          ? 'bg-stone-50/50 border-stone-150 opacity-55' 
                          : 'bg-white border-stone-200'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className={`w-4 h-4 rounded-full border flex items-center justify-center transition-colors ${
                          t.completed ? 'border-emerald-500 bg-emerald-500 text-white' : 'border-stone-300 bg-white'
                        }`}>
                          {t.completed && <Check size={10} className="stroke-[3]" />}
                        </div>
                        <span className={`text-xs font-sans ${t.completed ? 'line-through text-stone-400' : 'text-stone-800 font-medium'}`}>
                          {t.title}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className={`text-[8px] font-mono uppercase px-1.5 py-0.5 border ${
                          t.priority === 'high' 
                            ? 'border-red-200 text-red-600 bg-red-50/50' 
                            : 'border-blue-100 text-blue-600 bg-blue-50/20'
                        }`}>
                          {t.priority}
                        </span>
                        <span className="text-[10px] font-mono text-stone-400">{t.hours} hrs</span>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Mockup Coach advice quote */}
                <div className="p-3 bg-stone-50/50 border border-stone-100 rounded-lg text-stone-500 text-[11px] leading-relaxed relative flex gap-2.5 items-start">
                  <Brain size={16} className="text-stone-400 mt-0.5 shrink-0" />
                  <div>
                    <span className="font-mono text-[9px] text-amber-700 dark:text-amber-600 font-bold uppercase tracking-wider block">AI SYSTEM AUDITOR ADVICE:</span>
                    {dashboardDemoPanic ? (
                      <span className="text-red-600 font-semibold italic">
                        {(() => {
                          const incomplete = dashboardTasks.filter(t => !t.completed);
                          if (incomplete.length === 0) {
                            return `"Rescue complete! All critical slippage risks successfully mitigated. All workspace objectives have been completed."`;
                          }
                          const highPriorityIncomplete = incomplete.filter(t => t.priority === 'high');
                          if (highPriorityIncomplete.length > 1) {
                            return `"Immediate Action required. Critical slippage risk on: ${highPriorityIncomplete.map(t => t.title).join(' and ')}. All secondary administrative focus blocked."`;
                          } else if (highPriorityIncomplete.length === 1) {
                            return `"Urgent target: '${highPriorityIncomplete[0].title}' is currently at risk. Refocus deep cognitive resources here immediately."`;
                          } else {
                            return `"Attention: Remaining task '${incomplete[0].title}' is pending. Finalize this item to restore absolute focus."`;
                          }
                        })()}
                      </span>
                    ) : (
                      <span>"Workload velocity maintains stable momentum levels. Weekly completions trends positive (+14% offset). Maintain study pacing guidelines."</span>
                    )}
                  </div>
                </div>

              </div>

            </div>
          </div>

        </div>
      </section>

      {/* 4. Dynamic AI Action Plan Builder Simulator */}
      <section id="ai-plan-generator" className="py-24 bg-white border-b border-stone-100">
        <div className="max-w-5xl mx-auto px-6 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          
          <div className="lg:col-span-5 space-y-6">
            <div className="space-y-1.5">
              <span className="text-[10px] font-mono tracking-widest text-stone-400 uppercase">Real-Time Core Engine</span>
              <h2 className="font-sans font-medium text-2xl sm:text-3xl tracking-tight text-stone-900 leading-none">
                Instant Action Plan Synthesizer
              </h2>
            </div>
            <p className="text-stone-500 text-sm leading-relaxed">
              Experience the core parsing capability. Type in any upcoming academic, work, or development goal, and watch our handcrafted engine generate logical sequencing structures.
            </p>

            {/* Quick interactive presets */}
            <div className="space-y-2">
              <span className="text-[9px] font-mono text-stone-400 uppercase tracking-widest block font-bold">Suggested Goals</span>
              <div className="flex flex-wrap gap-2">
                {presetIdeas.map((preset, idx) => (
                  <button
                    key={idx}
                    onClick={() => setSimulatedGoal(preset)}
                    className="px-2.5 py-1 text-[10px] font-mono uppercase bg-stone-50 hover:bg-stone-100 border border-stone-200 text-stone-600 rounded transition-colors cursor-pointer"
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            {/* Simulator Input & Trigger button */}
            <div className="flex gap-2">
              <input
                type="text"
                value={simulatedGoal}
                onChange={e => setSimulatedGoal(e.target.value)}
                placeholder="Physics exam review, paper draft..."
                className="flex-1 px-3 py-2 text-xs border border-stone-200 rounded focus:outline-none focus:border-stone-900 font-mono"
              />
              <button
                onClick={handleRunSimulation}
                disabled={isSimulating}
                className="px-4 py-2 bg-stone-900 text-white font-mono text-[10px] font-bold uppercase tracking-wider rounded hover:bg-stone-800 disabled:opacity-50 transition-colors cursor-pointer"
              >
                {isSimulating ? 'PLANNING...' : 'GENERATE'}
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 bg-stone-50 p-6 rounded-xl border border-stone-200 min-h-[300px] flex flex-col justify-between relative overflow-hidden">
            
            {/* Simulation Loading / Result Panel */}
            <AnimatePresence mode="wait">
              {isSimulating ? (
                <motion.div 
                  key="sim-loading"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="flex flex-col items-center justify-center gap-4 py-12 flex-1"
                >
                  <Cpu className="animate-spin text-stone-500 stroke-[1.5]" size={32} />
                  <div className="text-center space-y-1">
                    <p className="font-mono text-xs uppercase font-bold text-stone-800">Calculating Focus Roadmaps</p>
                    <p className="font-mono text-[10px] text-stone-400 animate-pulse uppercase tracking-wider">
                      {['Deconstructing scope parameters...', 'Assessing cognitive load & velocity vectors...', 'Mapping priority sprints...', 'Optimizing schedules...'][simulationStep]}
                    </p>
                  </div>
                </motion.div>
              ) : simulationResult ? (
                <motion.div 
                  key="sim-result"
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="space-y-4 flex-1 flex flex-col justify-between"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between border-b border-stone-200 pb-2.5">
                      <div className="space-y-0.5">
                        <span className="text-[8px] font-mono uppercase bg-amber-500/10 border border-amber-300 text-amber-700 px-1.5 py-0.5 font-bold">AI ACTION TIMELINE</span>
                        <h4 className="text-xs font-mono font-bold uppercase truncate text-stone-900">{simulationResult.title}</h4>
                      </div>
                      <div className="text-right">
                        <span className="text-xs text-stone-400 font-mono">PRIORITY SCORE:</span>
                        <span className="block font-mono text-sm font-bold text-stone-900">{simulationResult.score}</span>
                      </div>
                    </div>

                    {/* Timeline items list */}
                    <div className="space-y-2.5 pt-1">
                      {simulationResult.subtasks.map((st: any, idx: number) => (
                        <div key={st.id} className="flex gap-3 items-start text-[11px]">
                          <div className="mt-0.5 w-4 h-4 rounded-full bg-stone-900 text-white flex items-center justify-center font-mono text-[9px] font-bold shrink-0">
                            {idx + 1}
                          </div>
                          <div className="min-w-0 flex-1 flex justify-between gap-4">
                            <p className="text-stone-700 truncate font-sans">{st.title}</p>
                            <div className="flex items-center gap-1.5 font-mono text-[9px] shrink-0">
                              <span className="text-stone-400">{st.time}</span>
                              <span className="text-stone-300">|</span>
                              <span className={st.difficulty === 'Hard' ? 'text-orange-500' : 'text-stone-400'}>{st.difficulty}</span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="pt-4 border-t border-stone-200 flex justify-between items-center text-[10px] font-mono text-stone-400">
                    <span>LAUNCH WITHIN APP TO INTERACT WITH CHECKPOINTS</span>
                    <button 
                      onClick={() => onGetStarted('register')}
                      className="text-stone-900 hover:underline uppercase font-bold flex items-center gap-1 cursor-pointer"
                    >
                      TRY FREE <ArrowRight size={12} />
                    </button>
                  </div>
                </motion.div>
              ) : null}
            </AnimatePresence>

          </div>

        </div>
      </section>

      {/* 5. A Gorgeous Handcrafted SVG Vector Diagram */}
      <section className="py-24 bg-stone-50/20 border-b border-stone-100 relative">
        <div className="max-w-7xl mx-auto px-6 space-y-16">
          
          <div className="text-center space-y-3">
            <span className="text-[10px] font-mono tracking-widest text-stone-400 uppercase">Architecture & Engine Flow</span>
            <h2 className="font-sans font-medium text-2xl sm:text-3xl tracking-tight text-stone-900">
              The Momentum Priority Engine
            </h2>
            <p className="max-w-xl mx-auto text-xs sm:text-sm text-stone-500">
              A blueprint model showing how raw deadlines flow through the parsing queues and reach structural synchronization.
            </p>
          </div>

          {/* Majestic vector line schematic block */}
          <div className="max-w-4xl mx-auto p-8 bg-white border border-stone-200 rounded-xl relative overflow-hidden">
            
            {/* Clean responsive SVG Diagram */}
            <div className="w-full h-auto py-4">
              <svg viewBox="0 0 800 240" className="w-full h-auto" fill="none" xmlns="http://www.w3.org/2000/svg">
                {/* Connection lines */}
                <line x1="160" y1="120" x2="280" y2="120" stroke="#E2E8F0" strokeWidth="2" strokeDasharray="4 4" />
                <line x1="400" y1="120" x2="520" y2="120" stroke="#E2E8F0" strokeWidth="2" />
                <line x1="640" y1="120" x2="720" y2="120" stroke="#E2E8F0" strokeWidth="2" strokeDasharray="4 4" />

                {/* Vertical connections for Coach routing */}
                <path d="M 340,165 L 340,200 L 580,200 L 580,165" stroke="#E2E8F0" strokeWidth="1.5" strokeDasharray="3 3" />

                {/* Node 1: Inputs */}
                <rect x="20" y="70" width="140" height="100" rx="6" fill="#FBFBFB" stroke="#1E293B" strokeWidth="1.5" />
                <text x="35" y="100" fill="#1E293B" fontFamily="monospace" fontSize="10" fontWeight="bold">01. USER DEADLINES</text>
                <text x="35" y="122" fill="#64748B" fontFamily="sans-serif" fontSize="10">Chemistry Finals</text>
                <text x="35" y="138" fill="#64748B" fontFamily="sans-serif" fontSize="10">Code Deployments</text>
                <text x="35" y="154" fill="#64748B" fontFamily="sans-serif" fontSize="10">Work Specifications</text>

                {/* Node 2: Priority Calculator Core */}
                <rect x="280" y="70" width="120" height="95" rx="6" fill="#1E293B" stroke="#0F172A" strokeWidth="2" />
                <text x="295" y="100" fill="#FCD34D" fontFamily="monospace" fontSize="10" fontWeight="bold">02. PRIORITY QUEUE</text>
                <text x="295" y="122" fill="#E2E8F0" fontFamily="sans-serif" fontSize="9">Analyze Urgency</text>
                <text x="295" y="136" fill="#E2E8F0" fontFamily="sans-serif" fontSize="9">Assess Slippage Risks</text>
                <text x="295" y="150" fill="#FCD34D" fontFamily="monospace" fontSize="9">GENERATE SCORE</text>

                {/* Node 3: Calendar Block Synchronizer */}
                <rect x="520" y="70" width="120" height="95" rx="6" fill="#FBFBFB" stroke="#1E293B" strokeWidth="1.5" />
                <text x="535" y="100" fill="#1E293B" fontFamily="monospace" fontSize="10" fontWeight="bold">03. TIME BLOCKER</text>
                <text x="535" y="122" fill="#64748B" fontFamily="sans-serif" fontSize="9">Divide deep work</text>
                <text x="535" y="136" fill="#64748B" fontFamily="sans-serif" fontSize="9">Prevent burnout</text>
                <text x="535" y="150" fill="#059669" fontFamily="sans-serif" fontSize="9" fontWeight="bold">SYNC TO AGENDA</text>

                {/* Node 4: Continuous Coach Audit (Bottom feedback loop) */}
                <rect x="420" y="185" width="160" height="30" rx="3" fill="#FFFBEB" stroke="#FCD34D" strokeWidth="1" />
                <text x="432" y="204" fill="#B45309" fontFamily="monospace" fontSize="9" fontWeight="bold">COACH FEEDBACK LOOP & VELOCITY</text>

                {/* Interactive diagram info indicators */}
                <circle cx="280" cy="120" r="4" fill="#F59E0B" />
                <circle cx="520" cy="120" r="4" fill="#059669" />
              </svg>
            </div>

            {/* Explainer captions */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-6 border-t border-stone-100 text-xs text-stone-500">
              <div className="space-y-1">
                <h4 className="font-mono font-bold text-stone-800">1. INPUT ACCUMULATOR</h4>
                <p className="leading-relaxed">Deadlines and syllabuses are loaded into a local-first secure sqlite/localStorage cache layer.</p>
              </div>
              <div className="space-y-1">
                <h4 className="font-mono font-bold text-stone-800">2. COGNITIVE AUDITOR</h4>
                <p className="leading-relaxed">Workloads are mathematically evaluated to identify timeline risks and compute action plans.</p>
              </div>
              <div className="space-y-1">
                <h4 className="font-mono font-bold text-stone-800">3. AGENDA DEPLOYMENT</h4>
                <p className="leading-relaxed">Parsed subtasks are aligned directly within the interactive daily calendar focus blocks.</p>
              </div>
            </div>

          </div>

        </div>
      </section>

      {/* 6. The Core Three Pillars */}
      <section id="core-features" className="py-24 bg-white border-b border-stone-100">
        <div className="max-w-7xl mx-auto px-6 space-y-16">
          
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="space-y-2">
              <span className="text-[10px] font-mono tracking-widest text-stone-400 uppercase">Engine Architecture</span>
              <h2 className="font-sans font-medium text-2xl sm:text-3xl tracking-tight text-stone-900 leading-none">
                Handcrafted Functional Pillars
              </h2>
            </div>
            <p className="max-w-sm text-xs sm:text-sm text-stone-500 font-mono uppercase tracking-tight">
              Focus is a state of execution, not an accident.
            </p>
          </div>

          {/* Beautifully styled three columns grids */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            
            {/* Pillar 1 */}
            <div className="p-8 border border-stone-100 bg-stone-50/30 rounded-lg space-y-6 flex flex-col justify-between hover:border-stone-300 transition-colors">
              <div className="space-y-4">
                <div className="w-10 h-10 border border-stone-900 flex items-center justify-center text-stone-900">
                  <Clock size={18} />
                </div>
                <div className="space-y-1.5">
                  <span className="font-mono text-[9px] uppercase tracking-wider text-amber-700 font-bold">MODULE 01</span>
                  <h3 className="font-sans font-semibold text-base text-stone-900">Sprint Tracking Engine</h3>
                </div>
                <p className="text-xs text-stone-500 leading-relaxed">
                  Real-time visual countdown timers warn you about approaching slipping points. Track total completed milestones and adjust estimated completion targets on the fly.
                </p>
              </div>
              <ul className="space-y-2 border-t border-stone-100 pt-4 font-mono text-[10px] text-stone-500 uppercase tracking-wide">
                <li className="flex items-center gap-2">
                  <span className="w-1 h-1 rounded-full bg-stone-900" />
                  <span>Slippage Risk Alarms</span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-1 h-1 rounded-full bg-stone-900" />
                  <span>Dynamic Hour Estimations</span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-1 h-1 rounded-full bg-stone-900" />
                  <span>Interactive checklists</span>
                </li>
              </ul>
            </div>

            {/* Pillar 2 */}
            <div className="p-8 border border-stone-100 bg-stone-50/30 rounded-lg space-y-6 flex flex-col justify-between hover:border-stone-300 transition-colors">
              <div className="space-y-4">
                <div className="w-10 h-10 border border-stone-900 flex items-center justify-center text-stone-900">
                  <Calendar size={18} />
                </div>
                <div className="space-y-1.5">
                  <span className="font-mono text-[9px] uppercase tracking-wider text-amber-700 font-bold">MODULE 02</span>
                  <h3 className="font-sans font-semibold text-base text-stone-900">Daily Focus Planner</h3>
                </div>
                <p className="text-xs text-stone-500 leading-relaxed">
                  A high-fidelity daily time blocker designed around cognitive capacity. Easily allocate focus windows and drag tasks directly into optimized time frames to guarantee deep productivity.
                </p>
              </div>
              <ul className="space-y-2 border-t border-stone-100 pt-4 font-mono text-[10px] text-stone-500 uppercase tracking-wide">
                <li className="flex items-center gap-2">
                  <span className="w-1 h-1 rounded-full bg-stone-900" />
                  <span>Hourly blocks allocation</span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-1 h-1 rounded-full bg-stone-900" />
                  <span>Cognitive load tracking</span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-1 h-1 rounded-full bg-stone-900" />
                  <span>Drag-to-Block alignments</span>
                </li>
              </ul>
            </div>

            {/* Pillar 3 */}
            <div className="p-8 border border-stone-100 bg-stone-50/30 rounded-lg space-y-6 flex flex-col justify-between hover:border-stone-300 transition-colors">
              <div className="space-y-4">
                <div className="w-10 h-10 border border-stone-900 flex items-center justify-center text-stone-900">
                  <Brain size={18} />
                </div>
                <div className="space-y-1.5">
                  <span className="font-mono text-[9px] uppercase tracking-wider text-amber-700 font-bold">MODULE 03</span>
                  <h3 className="font-sans font-semibold text-base text-stone-900">AI Coaching Workspace</h3>
                </div>
                <p className="text-xs text-stone-500 leading-relaxed">
                  Connect with your dynamic study coach. Receives custom structured summaries, logs chronological activity loops, and optimizes milestones sequence paths systematically.
                </p>
              </div>
              <ul className="space-y-2 border-t border-stone-100 pt-4 font-mono text-[10px] text-stone-500 uppercase tracking-wide">
                <li className="flex items-center gap-2">
                  <span className="w-1 h-1 rounded-full bg-stone-900" />
                  <span>Dynamic study guidelines</span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-1 h-1 rounded-full bg-stone-900" />
                  <span>Burnout detection logs</span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-1 h-1 rounded-full bg-stone-900" />
                  <span>Chronological metrics graphs</span>
                </li>
              </ul>
            </div>

          </div>

        </div>
      </section>

      {/* 7. Premium Testimonials Grid */}
      <section className="py-24 bg-stone-50/30 border-b border-stone-100">
        <div className="max-w-7xl mx-auto px-6 space-y-12">
          
          <div className="text-center space-y-3">
            <span className="text-[10px] font-mono tracking-widest text-stone-400 uppercase">Global Success Reviews</span>
            <h2 className="font-sans font-medium text-2xl sm:text-3xl tracking-tight text-stone-900">
              Validated by Creators & High Achievers
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            
            {/* Testimonial 1 */}
            <div className="bg-white p-6 border border-stone-200 rounded-lg space-y-4">
              <p className="text-stone-600 text-xs leading-relaxed italic">
                "As a software developer managing a complex rewrite, managing timelines was exhausting. Momentum AI is outstanding. The Action Plan generator split our goals into clear chunks, and the integrated Coach warnings stopped burnout."
              </p>
              <div className="flex items-center gap-3 pt-2">
                <div className="w-8 h-8 rounded-full bg-stone-100 border border-stone-200 flex items-center justify-center font-mono text-[11px] font-bold text-stone-700">
                  AK
                </div>
                <div>
                  <h4 className="text-xs font-semibold text-stone-950">Aarav K.</h4>
                  <p className="text-[9px] font-mono text-stone-400 uppercase">TECHNICAL LEAD, SYNDICATE API</p>
                </div>
              </div>
            </div>

            {/* Testimonial 2 */}
            <div className="bg-white p-6 border border-stone-200 rounded-lg space-y-4">
              <p className="text-stone-600 text-xs leading-relaxed italic">
                "The Daily Time Blocker has transformed my study schedule completely. I can visualize where each hour is allocated and sync everything with my academic goals. Handcrafted and extremely clean."
              </p>
              <div className="flex items-center gap-3 pt-2">
                <div className="w-8 h-8 rounded-full bg-stone-100 border border-stone-200 flex items-center justify-center font-mono text-[11px] font-bold text-stone-700">
                  MP
                </div>
                <div>
                  <h4 className="text-xs font-semibold text-stone-950">Maria P.</h4>
                  <p className="text-[9px] font-mono text-stone-400 uppercase">MEDICAL UNDERGRADUATE, MIT</p>
                </div>
              </div>
            </div>

            {/* Testimonial 3 */}
            <div className="bg-white p-6 border border-stone-200 rounded-lg space-y-4">
              <p className="text-stone-600 text-xs leading-relaxed italic">
                "No purple/blue gradients or glassmorphism fluff. Just a pristine white layout with deep navy accents and incredibly responsive checklists. Panic mode rescued our product release on schedule!"
              </p>
              <div className="flex items-center gap-3 pt-2">
                <div className="w-8 h-8 rounded-full bg-stone-100 border border-stone-200 flex items-center justify-center font-mono text-[11px] font-bold text-stone-700">
                  JS
                </div>
                <div>
                  <h4 className="text-xs font-semibold text-stone-950">Jordan S.</h4>
                  <p className="text-[9px] font-mono text-stone-400 uppercase">PRODUCT DESIGNER, GRIDSPACE</p>
                </div>
              </div>
            </div>

          </div>

        </div>
      </section>

      {/* 9. Interactive FAQs Accordion */}
      <section id="faqs" className="py-24 bg-stone-50/50 border-b border-stone-100">
        <div className="max-w-3xl mx-auto px-6 space-y-12">
          
          <div className="text-center space-y-3">
            <span className="text-[10px] font-mono tracking-widest text-stone-400 uppercase">Product Details</span>
            <h2 className="font-sans font-medium text-2xl sm:text-3xl tracking-tight text-stone-900">
              Frequently Asked Questions
            </h2>
          </div>

          <div className="space-y-4">
            {faqs.map((faq, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div 
                  key={idx} 
                  className="bg-white border border-stone-200 rounded-lg overflow-hidden transition-all duration-200"
                >
                  <button
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full p-5 text-left flex items-center justify-between text-xs sm:text-sm font-semibold text-stone-900 hover:text-stone-950 transition-colors cursor-pointer"
                  >
                    <span>{faq.q}</span>
                    <ChevronDown 
                      size={16} 
                      className={`text-stone-400 transition-transform duration-200 ${isOpen ? 'rotate-180 text-stone-900' : ''}`} 
                    />
                  </button>

                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.2 }}
                      >
                        <div className="p-5 pt-0 border-t border-stone-100 text-xs sm:text-sm text-stone-500 leading-relaxed">
                          {faq.a}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>

        </div>
      </section>

      {/* 10. Call to Action Banner */}
      <section className="py-24 bg-stone-950 text-white relative overflow-hidden">
        <div className="max-w-4xl mx-auto px-6 text-center space-y-8 relative z-10">
          <span className="text-[10px] font-mono tracking-widest text-amber-400 uppercase">Deploy Dynamic Focus Now</span>
          <h2 className="font-sans font-medium text-3xl sm:text-4xl tracking-tight leading-none text-stone-50">
            Synchronize your productive flow rate today.
          </h2>
          <p className="max-w-lg mx-auto text-stone-400 text-xs sm:text-sm leading-relaxed">
            Take control of your focus timelines, manage slipping thresholds, and build custom study checkpoints with our premium suite.
          </p>
          <div>
            <button
              onClick={() => onGetStarted('register')}
              className="bg-white text-stone-950 font-mono text-xs font-bold uppercase tracking-wider py-4 px-8 rounded inline-flex items-center gap-2 hover:bg-stone-100 transition-colors cursor-pointer shadow-lg"
            >
              <span>Initialize Workspace</span>
              <ArrowRight size={14} />
            </button>
          </div>
        </div>
      </section>

      {/* 11. Footer */}
      <footer className="bg-white border-t border-stone-100 py-12 px-6">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6 font-mono text-xs text-stone-400">
          <div className="flex items-center gap-2.5">
            <div className="w-6 h-6 bg-stone-950 flex items-center justify-center text-white font-mono font-bold tracking-tighter text-xs">
              M
            </div>
            <span className="text-stone-900 font-sans font-bold">MOMENTUM AI</span>
          </div>

          <div className="flex flex-wrap justify-center gap-8">
            <a href="#interactive-sandbox" className="hover:text-stone-900 transition-colors uppercase">Preview sandbox</a>
            <a href="#ai-plan-generator" className="hover:text-stone-900 transition-colors uppercase">Plan Builder</a>
          </div>

          <div className="flex items-center gap-2 text-[10px] text-emerald-600 font-bold uppercase tracking-widest">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            <span>● ALL SYSTEMS OPERATIONAL ON PORT 3000</span>
          </div>
        </div>

        <div className="max-w-7xl mx-auto mt-8 pt-8 border-t border-stone-100 flex flex-col sm:flex-row items-center justify-between gap-4 font-mono text-[10px] text-stone-400">
          <p>&copy; 2026 Momentum AI. Clean SaaS specifications. Handcrafted layout design. All rights reserved.</p>
          <p className="uppercase tracking-widest text-amber-600 font-bold">DEEP INTENSITY ALGORITHMS</p>
        </div>
      </footer>

    </div>
  );
}
