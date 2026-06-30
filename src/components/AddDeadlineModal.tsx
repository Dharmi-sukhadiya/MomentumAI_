/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, FormEvent } from 'react';
import { X, Plus, Trash2, Sparkles, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getApiUrl } from '../lib/api';

interface AddDeadlineModalProps {
  onClose: () => void;
  onSubmit: (data: {
    title: string;
    description: string;
    dueAt: string;
    category: string;
    urgencyLevel: 'low' | 'medium' | 'high';
    useAIPlan: boolean;
    manualSubTasks: { title: string; durationMinutes: number; description?: string; aiDeliverableHint?: string }[];
    estimatedTimeHours?: number;
    notes?: string;
  }) => Promise<void>;
}

export default function AddDeadlineModal({ onClose, onSubmit }: AddDeadlineModalProps) {
  const { token } = useAuth();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Academics');
  const [urgencyLevel, setUrgencyLevel] = useState<'low' | 'medium' | 'high'>('medium');
  const [estimatedTimeHours, setEstimatedTimeHours] = useState(2);
  const [notes, setNotes] = useState('');
  
  // Calculate default due date to 3 hours from now for testing convenience
  const defaultDue = new Date(Date.now() + 3 * 60 * 60 * 1000);
  // Format for datetime-local input (YYYY-MM-DDTHH:MM)
  const pad = (num: number) => String(num).padStart(2, '0');
  const formattedDefaultDue = `${defaultDue.getFullYear()}-${pad(defaultDue.getMonth() + 1)}-${pad(defaultDue.getDate())}T${pad(defaultDue.getHours())}:${pad(defaultDue.getMinutes())}`;
  const [dueAt, setDueAt] = useState(formattedDefaultDue);

  const [useAIPlan, setUseAIPlan] = useState(true);
  const [manualTasks, setManualTasks] = useState<{ title: string; durationMinutes: number }[]>([
    { title: 'Intro paragraph & core setup', durationMinutes: 15 }
  ]);
  const [aiSlices, setAiSlices] = useState<{
    title: string;
    durationMinutes: number;
    description: string;
    aiDeliverableHint: string;
  }[] | null>(null);
  const [isGeneratingBreakdown, setIsGeneratingBreakdown] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const addManualTask = () => {
    setManualTasks([...manualTasks, { title: '', durationMinutes: 20 }]);
  };

  const removeManualTask = (index: number) => {
    setManualTasks(manualTasks.filter((_, i) => i !== index));
  };

  const handleManualTaskChange = (index: number, field: 'title' | 'durationMinutes', value: any) => {
    const updated = [...manualTasks];
    if (field === 'durationMinutes') {
      updated[index][field] = Number(value) || 15;
    } else {
      updated[index][field] = value;
    }
    setManualTasks(updated);
  };

  const triggerAIBreakdown = async () => {
    setErrorMsg('');
    if (!title.trim()) {
      setErrorMsg('Please enter a Project Title first to help Gemini deconstruct it.');
      return;
    }

    try {
      setIsGeneratingBreakdown(true);
      const response = await fetch(getApiUrl('/api/ai/breakdown-task'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          taskTitle: title,
          taskDescription: description
        })
      });

      const resJson = await response.json();
      if (resJson.success) {
        setAiSlices(resJson.data);
      } else {
        throw new Error(resJson.error || 'Failed to generate task breakdown.');
      }
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.message || 'Error communicating with Gemini slicing engine.');
    } finally {
      setIsGeneratingBreakdown(false);
    }
  };

  const addSlice = () => {
    if (!aiSlices) return;
    setAiSlices([...aiSlices, {
      title: 'New Milestone Stage',
      durationMinutes: 20,
      description: 'Custom focus instructions.',
      aiDeliverableHint: 'Custom deliverable objective.'
    }]);
  };

  const removeSlice = (index: number) => {
    if (!aiSlices) return;
    setAiSlices(aiSlices.filter((_, i) => i !== index));
  };

  const handleSliceChange = (index: number, field: string, value: any) => {
    if (!aiSlices) return;
    const updated = [...aiSlices];
    if (field === 'durationMinutes') {
      updated[index] = { ...updated[index], [field]: Number(value) || 15 };
    } else {
      updated[index] = { ...updated[index], [field]: value };
    }
    setAiSlices(updated);
  };

  const handleFormSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!title.trim()) {
      setErrorMsg('Project Title is required.');
      return;
    }

    if (!dueAt) {
      setErrorMsg('Due Date and Time are required.');
      return;
    }

    if (!useAIPlan && manualTasks.some(t => !t.title.trim())) {
      setErrorMsg('All manual sub-tasks must have a title.');
      return;
    }

    try {
      setIsSubmitting(true);
      
      let finalSlices = aiSlices;
      if (useAIPlan && !finalSlices) {
        // Generate on-the-fly to prevent blocking the user
        const response = await fetch(getApiUrl('/api/ai/breakdown-task'), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({
            taskTitle: title,
            taskDescription: description
          })
        });

        const resJson = await response.json();
        if (resJson.success) {
          finalSlices = resJson.data;
        } else {
          throw new Error(resJson.error || 'Failed to generate task breakdown.');
        }
      }

      // Convert dueAt from local input format to ISO string
      const isoDue = new Date(dueAt).toISOString();

      await onSubmit({
        title,
        description,
        dueAt: isoDue,
        category,
        urgencyLevel,
        useAIPlan: false, // Since we already generated the slices!
        manualSubTasks: useAIPlan && finalSlices ? finalSlices : manualTasks,
        estimatedTimeHours,
        notes
      });
      onClose();
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Failed to create deadline.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-stone-900/40 dark:bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-800 w-full max-w-xl max-h-[90vh] overflow-y-auto flex flex-col transition-all shadow-xl">
        
        {/* Header */}
        <div className="border-b border-stone-200 dark:border-stone-800 px-6 py-4 flex items-center justify-between">
          <div>
            <h2 className="font-display font-bold text-lg text-stone-900 dark:text-stone-50">Create Momentum Task</h2>
            <p className="text-[11px] text-stone-500 font-mono tracking-wide uppercase">Initiate Action Plan Engine</p>
          </div>
          <button onClick={onClose} className="p-1 hover:bg-stone-100 dark:hover:bg-stone-800 text-stone-400 hover:text-stone-950 dark:hover:text-stone-200 transition-colors">
            <X size={18} />
          </button>
        </div>

        {/* Content Form */}
        <form onSubmit={handleFormSubmit} className="p-6 flex-1 space-y-5">
          {errorMsg && (
            <div className="p-3 bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 text-xs font-mono">
              [ERROR]: {errorMsg}
            </div>
          )}

          {/* Grid Layout fields */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5 md:col-span-2">
              <label className="text-xs font-mono font-medium text-stone-600 dark:text-stone-400 uppercase tracking-wide">Project Title</label>
              <input
                type="text"
                value={title}
                onChange={e => setTitle(e.target.value)}
                placeholder="e.g. CS101 Final Essay, UX Presentation Outline"
                className="w-full px-3 py-2 border border-stone-300 dark:border-stone-800 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-50 text-sm focus:outline-none focus:border-stone-900 dark:focus:border-stone-100 transition-all font-sans"
                required
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-mono font-medium text-stone-600 dark:text-stone-400 uppercase tracking-wide">Category</label>
              <select
                value={category}
                onChange={e => setCategory(e.target.value)}
                className="w-full px-3 py-2 border border-stone-300 dark:border-stone-800 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-50 text-sm focus:outline-none focus:border-stone-900 dark:focus:border-stone-100 transition-all"
              >
                <option value="Academics">Academics</option>
                <option value="Work">Work</option>
                <option value="Personal">Personal</option>
                <option value="Side Project">Side Project</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-mono font-medium text-stone-600 dark:text-stone-400 uppercase tracking-wide">Urgency / Priority</label>
              <select
                value={urgencyLevel}
                onChange={e => setUrgencyLevel(e.target.value as any)}
                className="w-full px-3 py-2 border border-stone-300 dark:border-stone-800 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-50 text-sm focus:outline-none focus:border-stone-900 dark:focus:border-stone-100 transition-all"
              >
                <option value="low">Low Priority</option>
                <option value="medium">Medium Priority</option>
                <option value="high">High Priority</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-mono font-medium text-stone-600 dark:text-stone-400 uppercase tracking-wide">Estimated Time (Hours)</label>
              <input
                type="number"
                value={estimatedTimeHours}
                onChange={e => setEstimatedTimeHours(Number(e.target.value) || 1)}
                min={1}
                max={100}
                className="w-full px-3 py-2 border border-stone-300 dark:border-stone-800 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-50 text-sm focus:outline-none focus:border-stone-900 dark:focus:border-stone-100 transition-all font-mono"
                required
              />
            </div>

            <div className="space-y-1.5 md:col-span-2">
              <label className="text-xs font-mono font-medium text-stone-600 dark:text-stone-400 uppercase tracking-wide">Deadline Time</label>
              <input
                type="datetime-local"
                value={dueAt}
                onChange={e => setDueAt(e.target.value)}
                className="w-full px-3 py-2 border border-stone-300 dark:border-stone-800 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-50 text-sm font-mono focus:outline-none focus:border-stone-900 dark:focus:border-stone-100 transition-all"
                required
              />
            </div>

            <div className="space-y-1.5 md:col-span-2">
              <label className="text-xs font-mono font-medium text-stone-600 dark:text-stone-400 uppercase tracking-wide">Brief Description / Requirements</label>
              <textarea
                value={description}
                onChange={e => setDescription(e.target.value)}
                rows={2}
                placeholder="List key rubrics, target length, or specific constraints to help AI customize your focus plan..."
                className="w-full px-3 py-2 border border-stone-300 dark:border-stone-800 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-50 text-sm focus:outline-none focus:border-stone-900 dark:focus:border-stone-100 transition-all font-sans resize-none"
              />
            </div>

            <div className="space-y-1.5 md:col-span-2">
              <label className="text-xs font-mono font-medium text-stone-600 dark:text-stone-400 uppercase tracking-wide">Task Notes</label>
              <textarea
                value={notes}
                onChange={e => setNotes(e.target.value)}
                rows={2}
                placeholder="Personal thoughts, scratch notes, code snippets, reference lines, or links..."
                className="w-full px-3 py-2 border border-stone-300 dark:border-stone-800 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-50 text-sm focus:outline-none focus:border-stone-900 dark:focus:border-stone-100 transition-all font-sans resize-none"
              />
            </div>
          </div>

          {/* Slicing Engine Switch */}
          <div className="border border-stone-200 dark:border-stone-800 p-4 bg-stone-50 dark:bg-stone-950/40 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles size={16} className="text-stone-900 dark:text-white" />
                <span className="text-xs font-display font-bold text-stone-900 dark:text-stone-100">AI Task Slicing Engine</span>
              </div>
              <button
                type="button"
                onClick={() => setUseAIPlan(!useAIPlan)}
                className={`text-[10px] font-mono px-2 py-1 border transition-colors cursor-pointer ${
                  useAIPlan
                    ? 'border-stone-900 bg-stone-900 text-white dark:border-white dark:bg-white dark:text-stone-900'
                    : 'border-stone-300 text-stone-500 dark:border-stone-700 hover:border-stone-900 dark:hover:border-white'
                }`}
              >
                {useAIPlan ? 'AI GENERATION ACTIVE' : 'MANUAL TASK CREATION'}
              </button>
            </div>

            {useAIPlan ? (
              <div className="space-y-4">
                <p className="text-xs text-stone-500 font-sans leading-relaxed">
                  Gemini will dissect your project goal and description into a series of highly granular, actionable focus stages.
                </p>
                
                {!aiSlices && !isGeneratingBreakdown ? (
                  <button
                    type="button"
                    onClick={triggerAIBreakdown}
                    disabled={!title.trim()}
                    className="flex items-center gap-2 border border-stone-900 bg-stone-900 text-white dark:border-white dark:bg-white dark:text-stone-900 text-xs font-mono tracking-wide px-4 py-3 w-full justify-center hover:opacity-90 transition-all cursor-pointer disabled:opacity-40 select-none"
                  >
                    <Sparkles size={14} /> DISSECT GOAL WITH GEMINI
                  </button>
                ) : isGeneratingBreakdown ? (
                  <div className="border border-stone-200 dark:border-stone-850 p-6 flex flex-col items-center justify-center text-center space-y-3 bg-stone-50 dark:bg-stone-950/20">
                    <Loader2 size={24} className="animate-spin text-stone-950 dark:text-white" />
                    <div className="space-y-1">
                      <p className="text-xs font-mono font-bold text-stone-900 dark:text-stone-100 uppercase tracking-wide">Deconstructing Goal with Gemini...</p>
                      <p className="text-[10px] text-stone-400 font-mono">Formulating sequential 15-to-60 minute active sprint phases</p>
                    </div>
                  </div>
                ) : aiSlices && (
                  <div className="space-y-4 animate-fade-in">
                    <div className="flex items-center justify-between border-b border-stone-200 dark:border-stone-800 pb-2">
                      <span className="text-[10px] font-mono text-stone-400 uppercase tracking-wider">Generated Sprints ({aiSlices.length})</span>
                      <button
                        type="button"
                        onClick={triggerAIBreakdown}
                        className="flex items-center gap-1.5 text-[10px] font-mono text-stone-600 dark:text-stone-400 hover:text-stone-950 dark:hover:text-white border border-stone-300 dark:border-stone-800 px-2 py-1 hover:bg-stone-50 dark:hover:bg-stone-800/40 transition-colors cursor-pointer select-none"
                      >
                        <Sparkles size={11} /> REGENERATE BREAKDOWN
                      </button>
                    </div>
                    
                    {/* List of Slices */}
                    <div className="space-y-4 max-h-[300px] overflow-y-auto pr-1">
                      {aiSlices.map((slice, idx) => (
                        <div key={idx} className="border border-stone-200 dark:border-stone-850 p-3 bg-white dark:bg-stone-900/40 space-y-2.5 relative">
                          <div className="flex gap-2 items-center">
                            <span className="w-5 h-5 rounded-full border border-stone-300 dark:border-stone-700 bg-stone-50 dark:bg-stone-950 text-[10px] font-mono flex items-center justify-center text-stone-500 font-bold">
                              {idx + 1}
                            </span>
                            <input
                              type="text"
                              value={slice.title}
                              onChange={e => handleSliceChange(idx, 'title', e.target.value)}
                              placeholder="Sprint title..."
                              className="flex-1 px-2 py-1 text-xs border border-stone-300 dark:border-stone-800 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-50 focus:outline-none"
                              required
                            />
                            <input
                              type="number"
                              value={slice.durationMinutes}
                              onChange={e => handleSliceChange(idx, 'durationMinutes', e.target.value)}
                              className="w-16 px-2 py-1 text-xs text-center border border-stone-300 dark:border-stone-800 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-50 focus:outline-none font-mono"
                              min={5}
                              max={180}
                              required
                            />
                            <span className="text-[10px] text-stone-400 font-mono">m</span>
                            <button
                              type="button"
                              onClick={() => removeSlice(idx)}
                              className="p-1 text-stone-400 hover:text-red-500 transition-colors cursor-pointer"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pl-7">
                            <div className="space-y-1">
                              <span className="text-[9px] font-mono text-stone-400 uppercase tracking-wider block">Instructions:</span>
                              <input
                                type="text"
                                value={slice.description}
                                onChange={e => handleSliceChange(idx, 'description', e.target.value)}
                                placeholder="What specifically to do in this phase..."
                                className="w-full px-2 py-1 text-[11px] border border-stone-200 dark:border-stone-850 bg-stone-50/50 dark:bg-stone-950/20 text-stone-700 dark:text-stone-300 focus:outline-none"
                                required
                              />
                            </div>
                            <div className="space-y-1">
                              <span className="text-[9px] font-mono text-stone-400 uppercase tracking-wider block">Deliverable target:</span>
                              <input
                                type="text"
                                value={slice.aiDeliverableHint}
                                onChange={e => handleSliceChange(idx, 'aiDeliverableHint', e.target.value)}
                                placeholder="e.g. Write a 3-bullet thesis list..."
                                className="w-full px-2 py-1 text-[11px] border border-stone-200 dark:border-stone-850 bg-stone-50/50 dark:bg-stone-950/20 text-stone-700 dark:text-stone-300 focus:outline-none"
                                required
                              />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={addSlice}
                      className="flex items-center gap-1 text-[11px] font-mono text-stone-700 dark:text-stone-300 hover:text-stone-950 dark:hover:text-white border-dashed border border-stone-300 dark:border-stone-800 px-3 py-1.5 w-full justify-center transition-colors hover:bg-stone-100/50 dark:hover:bg-stone-800/40 cursor-pointer select-none"
                    >
                      <Plus size={11} /> Add Custom Sprint Phase
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-xs text-stone-500 font-sans leading-relaxed">
                  Design your own custom timeline. Break your project into specific chronological stages.
                </p>
                <div className="space-y-2">
                  {manualTasks.map((task, idx) => (
                    <div key={idx} className="flex gap-2 items-center">
                      <input
                        type="text"
                        value={task.title}
                        onChange={e => handleManualTaskChange(idx, 'title', e.target.value)}
                        placeholder={`Stage ${idx+1} name...`}
                        className="flex-1 px-3 py-1 text-xs border border-stone-300 dark:border-stone-800 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-50 focus:outline-none"
                        required
                      />
                      <input
                        type="number"
                        value={task.durationMinutes}
                        onChange={e => handleManualTaskChange(idx, 'durationMinutes', e.target.value)}
                        className="w-16 px-2 py-1 text-xs text-center border border-stone-300 dark:border-stone-800 bg-white dark:bg-stone-900 text-stone-900 dark:text-stone-50 focus:outline-none font-mono"
                        min={5}
                        max={180}
                        required
                      />
                      <span className="text-[10px] text-stone-400 font-mono">m</span>
                      {manualTasks.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeManualTask(idx)}
                          className="p-1 text-stone-400 hover:text-red-500 transition-colors cursor-pointer"
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={addManualTask}
                    className="flex items-center gap-1 text-[11px] font-mono text-stone-700 dark:text-stone-300 hover:text-stone-950 dark:hover:text-white border-dashed border border-stone-300 dark:border-stone-800 px-3 py-1 w-full justify-center transition-colors hover:bg-stone-100/50 dark:hover:bg-stone-800/40 cursor-pointer select-none"
                  >
                    <Plus size={11} /> Add Sprint Stage
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Form Actions */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-stone-200 dark:border-stone-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-mono border border-stone-300 dark:border-stone-800 text-stone-600 dark:text-stone-400 hover:border-stone-900 dark:hover:border-white hover:text-stone-950 dark:hover:text-white transition-all cursor-pointer select-none"
            >
              CANCEL
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-5 py-2 text-xs font-mono border border-stone-950 bg-stone-950 text-white hover:bg-stone-900 dark:border-white dark:bg-white dark:text-stone-950 dark:hover:bg-stone-100 flex items-center gap-2 cursor-pointer disabled:opacity-50 select-none"
            >
              {isSubmitting ? (
                <>
                  <Loader2 size={13} className="animate-spin" />
                  SAVING SPRINT GOAL...
                </>
              ) : (
                <>
                  INITIATE TIMELINE
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
