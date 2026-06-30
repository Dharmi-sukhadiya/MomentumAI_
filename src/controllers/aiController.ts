/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Request, Response } from 'express';
import { GoogleGenAI, Type } from '@google/genai';
import { dbInstance } from '../db/db';
import { TaskStatus, SubTask, PanicSprint } from '../types';

// Lazy-initialize Gemini client to prevent crashes if key is missing during startup
let aiClient: GoogleGenAI | null = null;

function getGeminiClient(): GoogleGenAI {
  if (!aiClient) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      console.warn("GEMINI_API_KEY is not defined. AI functions will run in simulated expert-mode.");
    }
    aiClient = new GoogleGenAI({
      apiKey: apiKey || 'MOCK_KEY_FOR_DEV_IF_NONE_SPECIFIED',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return aiClient;
}

// Safe JSON Parsing Helper
function safeParseJSON(text: string): any {
  if (!text) {
    throw new Error("Empty input for JSON parsing.");
  }
  let cleaned = text.trim();
  // Strip markdown code block wrapper if present
  if (cleaned.startsWith('```')) {
    const firstNewline = cleaned.indexOf('\n');
    if (firstNewline !== -1) {
      cleaned = cleaned.substring(firstNewline + 1);
    }
    if (cleaned.endsWith('```')) {
      cleaned = cleaned.substring(0, cleaned.length - 3);
    }
    cleaned = cleaned.trim();
  }

  try {
    return JSON.parse(cleaned);
  } catch (err) {
    // Fallback: try to extract JSON array or object using regex/brackets
    const firstBracket = cleaned.indexOf('[');
    const firstBrace = cleaned.indexOf('{');
    
    let startIndex = -1;
    let endIndex = -1;
    
    if (firstBracket !== -1 && (firstBrace === -1 || firstBracket < firstBrace)) {
      startIndex = firstBracket;
      endIndex = cleaned.lastIndexOf(']');
    } else if (firstBrace !== -1) {
      startIndex = firstBrace;
      endIndex = cleaned.lastIndexOf('}');
    }
    
    if (startIndex !== -1 && endIndex !== -1 && endIndex > startIndex) {
      const extracted = cleaned.substring(startIndex, endIndex + 1);
      try {
        return JSON.parse(extracted);
      } catch (innerErr) {
        console.error("Failed inner JSON parse attempt:", innerErr);
      }
    }
    throw err;
  }
}

// Simulated Task Breakdowns
function getSimulatedBreakdown(taskTitle: string): Omit<SubTask, 'id' | 'status' | 'order'>[] {
  const titleLower = taskTitle.toLowerCase();
  
  if (
    titleLower.includes('code') || 
    titleLower.includes('app') || 
    titleLower.includes('dev') || 
    titleLower.includes('web') || 
    titleLower.includes('build') || 
    titleLower.includes('api') || 
    titleLower.includes('bug') || 
    titleLower.includes('fix') ||
    titleLower.includes('program') ||
    titleLower.includes('software')
  ) {
    return [
      {
        title: `Design Architecture & Boilerplate`,
        durationMinutes: 15,
        description: `Map out the database schemas, component hierarchy, and create main entry files.`,
        aiDeliverableHint: 'Write down a clean file structure list and set up index/main files.'
      },
      {
        title: 'Develop Backend API Routes',
        durationMinutes: 30,
        description: 'Implement the database query functions, API endpoints, and test with mock inputs.',
        aiDeliverableHint: 'Complete working route handlers that return valid JSON responses.'
      },
      {
        title: 'Build UI Components & Layout',
        durationMinutes: 45,
        description: 'Create frontend views, connect state selectors, and hook up interactive actions.',
        aiDeliverableHint: 'Verify styling displays perfectly and can trigger basic data mutations.'
      },
      {
        title: 'Perform Full Integration & Testing',
        durationMinutes: 30,
        description: 'Verify frontend/backend end-to-end flows, handle error loading states, and fix bugs.',
        aiDeliverableHint: 'Successfully execute a full user cycle without console warnings.'
      }
    ];
  }
  
  if (
    titleLower.includes('essay') ||
    titleLower.includes('paper') ||
    titleLower.includes('write') ||
    titleLower.includes('report') ||
    titleLower.includes('thesis') ||
    titleLower.includes('doc') ||
    titleLower.includes('presentation') ||
    titleLower.includes('outline')
  ) {
    return [
      {
        title: `Research and gathering for ${taskTitle}`,
        durationMinutes: 15,
        description: `Search for references, gather sources, and organize raw information needed.`,
        aiDeliverableHint: 'Identify 3 core sources or bullet points of data.'
      },
      {
        title: 'Create Outline & Plan Structure',
        durationMinutes: 20,
        description: 'Establish the document skeleton or development modules sequentially.',
        aiDeliverableHint: 'Write down 5 clean structural sections.'
      },
      {
        title: 'Flesh Out Core Sections',
        durationMinutes: 45,
        description: 'Dive straight into writing the central elements without overthinking typos.',
        aiDeliverableHint: 'Complete the first substantial working draft segment.'
      },
      {
        title: 'Refinement, Review & Polish',
        durationMinutes: 30,
        description: 'Iterate on draft elements, fix errors, verify correctness, and clean up formatting.',
        aiDeliverableHint: 'Verify all criteria are met and review final work.'
      }
    ];
  }

  // Default General Task Slices
  return [
    {
      title: `Define Scope & Goals of ${taskTitle}`,
      durationMinutes: 15,
      description: `Clarify the objective, outline the final output, and break down any known constraints.`,
      aiDeliverableHint: 'Draft a 1-paragraph summary of the desired outcome.'
    },
    {
      title: 'Gather Core Requirements & Tools',
      durationMinutes: 20,
      description: 'Prepare materials, select technologies/templates, and verify environment works.',
      aiDeliverableHint: 'List all dependencies, books, or components required to start.'
    },
    {
      title: 'Execution & Iterative Build',
      durationMinutes: 45,
      description: 'Perform the core heavy-lifting work, focusing strictly on progress over perfection.',
      aiDeliverableHint: 'Complete a fully operational prototype of the deliverable.'
    },
    {
      title: 'Final Quality Review & Polish',
      durationMinutes: 30,
      description: 'Double check requirements, run validation tests, and clean up any loose ends.',
      aiDeliverableHint: 'Verify completed status and back up or export the final work.'
    }
  ];
}

// 1. Generate Action Plan
export const generateActionPlan = async (req: Request, res: Response) => {
  try {
    const { deadlineId } = req.body;
    const userId = (req as any).userId;
    const token = (req as any).userToken;
    const deadline = await dbInstance.getDeadlineById(deadlineId, token);
    if (!deadline || deadline.userId !== userId) {
      res.status(404).json({ success: false, error: 'Deadline not found' });
      return;
    }

    const isMock = !process.env.GEMINI_API_KEY;
    let subTasks: Omit<SubTask, 'id' | 'status' | 'order'>[] = [];

    if (isMock) {
      // High-quality simulated response if API key is missing
      subTasks = [
        {
          title: `Analyze requirements for ${deadline.title}`,
          durationMinutes: 15,
          description: 'Review the prompt guidelines, mark key requirements, and build a rough conceptual framework.',
          aiDeliverableHint: 'Write down 3 core thesis pillars and double-check prompt pages/wordcount targets.'
        },
        {
          title: 'Draft Structural Skeleton & Arguments',
          durationMinutes: 30,
          description: 'Map out the specific arguments for each section or component. Keep bullet points direct.',
          aiDeliverableHint: 'Complete a brief 1-line summary outline for the Intro, Body A, Body B, and Conclusion.'
        },
        {
          title: 'High-Velocity Focus Draft (Zero Editing)',
          durationMinutes: 45,
          description: 'Write the core content of the primary sections. Do not stop to correct styling or typos.',
          aiDeliverableHint: 'Write at least 300 words of raw material focusing solely on argument density.'
        },
        {
          title: 'Polish, Cite, and Validate Deliverable',
          durationMinutes: 20,
          description: 'Review formatting, insert correct citations, verify requirements match, and export final files.',
          aiDeliverableHint: 'Read the intro and conclusion aloud, run a spellcheck, and export as required PDF/Archive.'
        }
      ];
    } else {
      try {
        const ai = getGeminiClient();
        const prompt = `
          You are a world-class high-velocity productivity architect.
          We have a looming deadline: "${deadline.title}"
          Description of work: "${deadline.description || 'No description provided.'}"
          The deadline is scheduled for: ${deadline.dueAt} (Current time is ${new Date().toISOString()}).
          
          Break down this project into a strict, realistic, and sequential set of 3 to 5 actionable 15-to-45 minute work milestones.
          Each milestone MUST have a concrete, human-understandable deliverable hint that unblocks writer's block immediately (e.g. "Draft the exactly 3-sentence intro paragraph", "Outline the exact JSON response structure").
          Avoid vague goals. Keep it highly tactical.
        `;

        const response = await ai.models.generateContent({
          model: 'gemini-3.5-flash',
          contents: prompt,
          config: {
            systemInstruction: 'You are an expert deadline-rescue coach. You help procrastinating students and builders finish high-stakes work on time by slicing complex tasks into quick sprints.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING, description: 'Very short, active verb title (e.g., Draft Thesis & Outline)' },
                  durationMinutes: { type: Type.INTEGER, description: 'Strict time limit for this sprint (15, 20, 30, or 45)' },
                  description: { type: Type.STRING, description: 'Action instruction on what specifically to focus on' },
                  aiDeliverableHint: { type: Type.STRING, description: 'Extremely specific physical deliverable that signals task is complete' }
                },
                required: ['title', 'durationMinutes', 'description', 'aiDeliverableHint']
              }
            }
          }
        });

        const text = response.text;
        if (text) {
          subTasks = safeParseJSON(text);
        } else {
          throw new Error("No response returned from Gemini API");
        }
      } catch (err: any) {
        console.warn("Gemini generateActionPlan failed, falling back to simulated action plan:", err.message || err);
        subTasks = getSimulatedBreakdown(deadline.title);
      }
    }

    // Format subtasks and update DB
    const formattedSubtasks: SubTask[] = subTasks.map((t, idx) => ({
      id: `task-${Date.now()}-${idx}`,
      title: t.title,
      durationMinutes: t.durationMinutes,
      description: t.description,
      status: TaskStatus.UPCOMING,
      order: idx + 1,
      aiDeliverableHint: t.aiDeliverableHint
    }));

    const updated = await dbInstance.updateDeadline(deadlineId, {
      subTasks: formattedSubtasks,
      currentSubTaskId: formattedSubtasks[0]?.id
    }, token);

    res.json({ success: true, data: updated });
  } catch (error) {
    console.error("Action Plan Error:", error);
    res.status(500).json({ success: false, error: (error as Error).message });
  }
};

// 2. Trigger Panic Mode Rescue
export const triggerPanicRescue = async (req: Request, res: Response) => {
  try {
    const { deadlineId } = req.body;
    const userId = (req as any).userId;
    const token = (req as any).userToken;
    const deadline = await dbInstance.getDeadlineById(deadlineId, token);
    if (!deadline || deadline.userId !== userId) {
      res.status(404).json({ success: false, error: 'Deadline not found' });
      return;
    }

    // Calculate remaining time
    const msRemaining = new Date(deadline.dueAt).getTime() - Date.now();
    const minutesRemaining = Math.max(10, Math.round(msRemaining / (60 * 1000)));

    const isMock = !process.env.GEMINI_API_KEY;
    let rescueData: {
      sprintGoal: string;
      strategyName: string;
      tacticalDirectives: string[];
      revisedSubTasks: Omit<SubTask, 'id' | 'status' | 'order'>[];
    };

    if (isMock) {
      rescueData = {
        sprintGoal: 'Assemble and submit a 1.5-page functional draft focusing strictly on the critical core arguments',
        strategyName: 'The Skeleton Rush Protocol',
        tacticalDirectives: [
          'Discard all secondary literature reviews and complex formatting.',
          'Write raw, rapid body paragraphs based solely on current knowledge.',
          'Write a simplified summary conclusion immediately after drafting body lines.',
          'Do NOT stop to edit typos until the full structural skeleton is on paper.'
        ],
        revisedSubTasks: [
          {
            title: 'Assemble Outline & Introduction Core',
            durationMinutes: Math.round(minutesRemaining * 0.25),
            description: 'Write a raw 3-sentence introduction and draft section headings.',
            aiDeliverableHint: 'A complete document skeleton with clear, empty headings ready to be filled.'
          },
          {
            title: 'Bullet-Draft Critical Content',
            durationMinutes: Math.round(minutesRemaining * 0.50),
            description: 'Flesh out each heading with raw bulleted paragraphs. Expand key sentences rapidly.',
            aiDeliverableHint: 'Written paragraphs of at least 250-400 words across the headings.'
          },
          {
            title: 'Emergency Proofread & Submit',
            durationMinutes: Math.round(minutesRemaining * 0.25),
            description: 'Run spellcheck, format headings, export, and complete submission forms.',
            aiDeliverableHint: 'The exported final PDF document and upload receipts.'
          }
        ]
      };
    } else {
      try {
        const ai = getGeminiClient();
        const prompt = `
          CRITICAL EMERGENCY: The user is PANICKING.
          They have a looming deadline: "${deadline.title}"
          Description: "${deadline.description || ''}"
          Only ${minutesRemaining} minutes remain until the absolute deadline.
          
          You must act as an elite "Deadline Medic". Strip away all fluff, perfectionism, and unnecessary details.
          Generate a compressed, high-velocity "Rescue Sprint" outline that fits perfectly into the remaining ${minutesRemaining} minutes.
          
          Generate:
          1. A clear 'sprintGoal' explaining the absolute Minimum Viable Product they must aim for (e.g., "A 1-page structured bulleted draft").
          2. A high-impact 'strategyName' (e.g., "The MVP Outlining Squeeze").
          3. A list of exactly 4 strict, no-nonsense 'tacticalDirectives' (e.g. "Skip the bibliography for now", "Write raw, unedited text").
          4. A revised set of exactly 2 or 3 high-intensity 'revisedSubTasks' that sum up to the remaining ${minutesRemaining} minutes.
        `;

        const response = await ai.models.generateContent({
          model: 'gemini-3.5-flash',
          contents: prompt,
          config: {
            systemInstruction: 'You are an aggressive deadline crisis responder. You speak with direct, encouraging, high-agency language. No fluff, no lectures, just action.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                sprintGoal: { type: Type.STRING },
                strategyName: { type: Type.STRING },
                tacticalDirectives: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING }
                },
                revisedSubTasks: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      title: { type: Type.STRING },
                      durationMinutes: { type: Type.INTEGER },
                      description: { type: Type.STRING },
                      aiDeliverableHint: { type: Type.STRING }
                    },
                    required: ['title', 'durationMinutes', 'description', 'aiDeliverableHint']
                  }
                }
              },
              required: ['sprintGoal', 'strategyName', 'tacticalDirectives', 'revisedSubTasks']
            }
          }
        });

        const text = response.text;
        if (text) {
          rescueData = safeParseJSON(text);
        } else {
          throw new Error("No response returned from Gemini API");
        }
      } catch (err: any) {
        console.warn("Gemini triggerPanicRescue failed, falling back to simulated rescue plan:", err.message || err);
        rescueData = {
          sprintGoal: 'Assemble and submit a 1.5-page functional draft focusing strictly on the critical core arguments',
          strategyName: 'The Skeleton Rush Protocol',
          tacticalDirectives: [
            'Discard all secondary literature reviews and complex formatting.',
            'Write raw, rapid body paragraphs based solely on current knowledge.',
            'Write a simplified summary conclusion immediately after drafting body lines.',
            'Do NOT stop to edit typos until the full structural skeleton is on paper.'
          ],
          revisedSubTasks: [
            {
              title: 'Assemble Outline & Introduction Core',
              durationMinutes: Math.round(minutesRemaining * 0.25),
              description: 'Write a raw 3-sentence introduction and draft section headings.',
              aiDeliverableHint: 'A complete document skeleton with clear, empty headings ready to be filled.'
            },
            {
              title: 'Bullet-Draft Critical Content',
              durationMinutes: Math.round(minutesRemaining * 0.50),
              description: 'Flesh out each heading with raw bulleted paragraphs. Expand key sentences rapidly.',
              aiDeliverableHint: 'Written paragraphs of at least 250-400 words across the headings.'
            },
            {
              title: 'Emergency Proofread & Submit',
              durationMinutes: Math.round(minutesRemaining * 0.25),
              description: 'Run spellcheck, format headings, export, and complete submission forms.',
              aiDeliverableHint: 'The exported final PDF document and upload receipts.'
            }
          ]
        };
      }
    }

    // Process and update DB
    const formattedSubtasks: SubTask[] = rescueData.revisedSubTasks.map((t, idx) => ({
      id: `panic-task-${Date.now()}-${idx}`,
      title: t.title,
      durationMinutes: t.durationMinutes,
      description: t.description,
      status: TaskStatus.UPCOMING,
      order: idx + 1,
      aiDeliverableHint: t.aiDeliverableHint
    }));

    const sprintId = `sprint-${Date.now()}`;
    const newSprint: PanicSprint = {
      id: sprintId,
      deadlineId,
      sprintGoal: rescueData.sprintGoal,
      originalTimelineMinutes: minutesRemaining,
      remainingMinutes: minutesRemaining,
      strategyName: rescueData.strategyName,
      tacticalDirectives: rescueData.tacticalDirectives,
      activeSubTaskId: formattedSubtasks[0]?.id,
      createdAt: new Date().toISOString()
    };

    // Save Sprint details
    await dbInstance.createPanicSprint(newSprint, token);

    // Update deadline
    const updated = await dbInstance.updateDeadline(deadlineId, {
      subTasks: formattedSubtasks,
      currentSubTaskId: formattedSubtasks[0]?.id,
      panicModeActive: true,
      panicSprintId: sprintId,
      urgencyLevel: 'panic'
    }, token);

    res.json({ success: true, data: { deadline: updated, sprint: newSprint } });
  } catch (error) {
    console.error("Panic Rescue Error:", error);
    res.status(500).json({ success: false, error: (error as Error).message });
  }
};

// 3. AI Copilot Interactive Help
export const getCopilotSuggestion = async (req: Request, res: Response) => {
  try {
    const { deadlineId, subTaskId, promptInput, messageHistory } = req.body;
    const userId = (req as any).userId;
    const token = (req as any).userToken;

    const deadline = await dbInstance.getDeadlineById(deadlineId, token);
    if (!deadline || deadline.userId !== userId) {
      res.status(404).json({ success: false, error: 'Deadline not found' });
      return;
    }

    const subTask = deadline.subTasks.find(t => t.id === subTaskId);
    if (!subTask) {
      res.status(404).json({ success: false, message: 'Active sub-task not found' });
      return;
    }

    const isMock = !process.env.GEMINI_API_KEY;
    let aiResponse = "";

    if (isMock) {
      aiResponse = `Here is a high-velocity outline and content starter to unblock your current task: "**${subTask.title}**".

### 💡 Tactical Outline Strategy
1. **Core Angle**: Address the core problem immediately. Write your main argument or feature concept in 1 raw sentence.
2. **Drafting Block**: Focus on raw content first. Don't style, format, or fix typos yet. 
3. **Specific Delivery Action**: Keep your focus strictly on: *"${subTask.aiDeliverableHint}"*.

### ✍️ Draft Template / Starter Lines
> *"The critical issue in low-latency systems is that resource-negotiation overhead often surpasses actual query processing times. By introducing an in-memory queue at the daemon level, we can bypass..."*

How does this look? Copy this starter, expand on the queue mechanism, and let me know when you are ready to proofread!`;
    } else {
      try {
        const ai = getGeminiClient();
        
        const chatHistoryPrompt = (messageHistory || [])
          .map((m: any) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.text}`)
          .join('\n');

        const fullPrompt = `
          You are a highly efficient, supportive, and tactical AI Co-pilot inside Momentum AI.
          
          The user is currently working on:
          Deadline Project: "${deadline.title}"
          Active Sub-task: "${subTask.title}"
          Task Target: "${subTask.description}"
          Required Deliverable: "${subTask.aiDeliverableHint}"
          
          Previous Conversation History:
          ${chatHistoryPrompt || 'No prior chat.'}
          
          User's direct query/request for help:
          "${promptInput}"
          
          Provide extremely concrete, actionable, and immediately usable material (e.g., drafts, outlines, bullet points, or coding outlines) to solve their current writing or task-building block. Avoid long introductions, motivational lectures, or generic advice. Dive straight into giving them raw content they can copy, paste, and modify. Keep the tone sharp, supportive, and direct.
        `;

        const response = await ai.models.generateContent({
          model: 'gemini-3.5-flash',
          contents: fullPrompt,
          config: {
            systemInstruction: 'You are a professional full-stack writing and technical coding companion. Your goal is to maximize user velocity by providing high-yield draft chunks.'
          }
        });

        aiResponse = response.text || "I was unable to formulate a response. Let's try restructuring your query.";
      } catch (err: any) {
        console.warn("Gemini getCopilotSuggestion failed, falling back to simulated co-pilot response:", err.message || err);
        aiResponse = `Here is a high-velocity outline and content starter to help you with: "**${subTask.title}**".

### 💡 Tactical Outline Strategy
1. **Core Angle**: Address the core problem immediately. Focus on the main argument or feature concept.
2. **Drafting Block**: Focus on raw content first. Don't style, format, or fix typos yet. 
3. **Specific Delivery Action**: Keep your focus strictly on: *"${subTask.aiDeliverableHint}"*.

### ✍️ Draft Template / Starter Lines
Based on your input "${promptInput}", try drafting it starting with:
> *"The key to resolving the current block lies in defining a clean modular abstraction. Let's lay down a simple functional structure, then implement helper methods iteratively..."*

How does this sound? Copy this starter, expand on your specific task criteria, and let me know how I can further refine it!`;
      }
    }

    res.json({ success: true, data: aiResponse });
  } catch (error) {
    console.error("Copilot Error:", error);
    res.status(500).json({ success: false, error: (error as Error).message });
  }
};

// 4. AI Task Breakdown Generator
export const generateTaskBreakdown = async (req: Request, res: Response) => {
  try {
    const { taskTitle, taskDescription } = req.body;
    const userId = (req as any).userId;

    if (!userId) {
      res.status(401).json({ success: false, error: 'Unauthorized: User ID not found.' });
      return;
    }

    if (!taskTitle) {
      res.status(400).json({ success: false, error: 'Task Title is required.' });
      return;
    }

    const isMock = !process.env.GEMINI_API_KEY;
    let subTasks: Omit<SubTask, 'id' | 'status' | 'order'>[] = [];

    if (isMock) {
      // High-quality simulated response if API key is missing
      subTasks = [
        {
          title: `Research and gathering for ${taskTitle}`,
          durationMinutes: 15,
          description: `Search for references, gather sources, and organize raw information needed for ${taskTitle}.`,
          aiDeliverableHint: 'Identify 3 core sources or bullet points of data.'
        },
        {
          title: 'Create Outline & Plan Structure',
          durationMinutes: 20,
          description: 'Establish the document skeleton or development modules sequentially.',
          aiDeliverableHint: 'Write down 5 clean structural sections.'
        },
        {
          title: 'Flesh Out Core Sections',
          durationMinutes: 45,
          description: 'Dive straight into writing or coding the central elements without overthinking typos.',
          aiDeliverableHint: 'Complete the first substantial working draft segment.'
        },
        {
          title: 'Refinement & Review',
          durationMinutes: 30,
          description: 'Iterate on draft elements, fix errors, verify correctness, and clean up formatting.',
          aiDeliverableHint: 'Verify all criteria are met and review final work.'
        },
        {
          title: 'Final Touches & Submission Prep',
          durationMinutes: 15,
          description: 'Package, polish, double-check all requirements, and prepare for presentation/upload.',
          aiDeliverableHint: 'Verify working status and export/submit.'
        }
      ];
    } else {
      try {
        const ai = getGeminiClient();
        const prompt = `
          You are a world-class high-velocity productivity architect.
          A user has requested an AI breakdown for the following major task:
          Goal: "${taskTitle}"
          Context: "${taskDescription || 'None provided'}"
          
          Break down this project into a strict, realistic, and sequential set of 4 to 6 actionable 15-to-60 minute work milestones.
          Each milestone MUST have a concrete, human-understandable deliverable hint that unblocks writer's block immediately (e.g. "Draft a 3-bullet list of goals", "Write down 2 key references", "Create index.ts with boilerplate routes").
          Avoid vague descriptions. Keep it highly tactical.
        `;

        const response = await ai.models.generateContent({
          model: 'gemini-3.5-flash',
          contents: prompt,
          config: {
            systemInstruction: 'You are an expert deadline-rescue coach. You help procrastinating students and builders finish high-stakes work on time by slicing complex tasks into quick sprints.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING, description: 'Very short, active verb title (e.g., Draft Thesis & Outline)' },
                  durationMinutes: { type: Type.INTEGER, description: 'Strict time limit for this sprint in minutes (15, 20, 30, 45, or 60)' },
                  description: { type: Type.STRING, description: 'Action instruction on what specifically to focus on' },
                  aiDeliverableHint: { type: Type.STRING, description: 'Extremely specific physical deliverable that signals task is complete' }
                },
                required: ['title', 'durationMinutes', 'description', 'aiDeliverableHint']
              }
            }
          }
        });

        const text = response.text;
        if (text) {
          subTasks = safeParseJSON(text);
        } else {
          throw new Error("No response returned from Gemini API");
        }
      } catch (err: any) {
        console.warn("Gemini generateTaskBreakdown failed, falling back to simulated breakdown:", err.message || err);
        subTasks = getSimulatedBreakdown(taskTitle);
      }
    }

    res.json({ success: true, data: subTasks });
  } catch (error) {
    console.error("Task Breakdown Error:", error);
    res.status(500).json({ success: false, error: (error as Error).message });
  }
};

// 5. AI Priority Engine
export const generatePriorityAnalysis = async (req: Request, res: Response) => {
  try {
    const { deadlineId } = req.body;
    const userId = (req as any).userId;
    const token = (req as any).userToken;

    if (!userId) {
      res.status(401).json({ success: false, error: 'Unauthorized: User ID not found.' });
      return;
    }

    const deadline = await dbInstance.getDeadlineById(deadlineId, token);
    if (!deadline || deadline.userId !== userId) {
      res.status(404).json({ success: false, error: 'Deadline not found' });
      return;
    }

    const allDeadlines = await dbInstance.getDeadlines(userId, token);
    const completedCount = allDeadlines.filter(d => d.isCompleted).length;
    const totalCount = allDeadlines.length;
    const completionRate = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 75;

    const isMock = !process.env.GEMINI_API_KEY;
    let analysis;

    if (isMock) {
      // High quality mock calculation
      const daysLeft = (new Date(deadline.dueAt).getTime() - Date.now()) / (1000 * 60 * 60 * 24);
      let score = 50;
      let urgency: 'low' | 'medium' | 'high' | 'critical' = 'medium';
      
      if (daysLeft < 1 || deadline.urgencyLevel === 'panic') {
        score = 95;
        urgency = 'critical';
      } else if (daysLeft < 3 || deadline.urgencyLevel === 'high') {
        score = 82;
        urgency = 'high';
      } else if (daysLeft < 7 || deadline.urgencyLevel === 'medium') {
        score = 64;
        urgency = 'medium';
      } else {
        score = 28;
        urgency = 'low';
      }

      analysis = {
        priorityScore: score,
        urgency: urgency,
        reasoning: `Calculated from a remaining time of ${daysLeft > 0 ? Math.round(daysLeft * 24) : 0} hours, an estimated effort of ${deadline.estimatedTimeHours || 2} hours, urgency designation "${deadline.urgencyLevel}", and your current overall task completion rate of ${completionRate}%.`,
        recommendedAction: `Start with the first sprint "${deadline.subTasks[0]?.title || 'Research'}" immediately to build initial momentum. Set a 25-minute uninterrupted timer.`,
        analyzedAt: new Date().toISOString()
      };
    } else {
      try {
        const ai = getGeminiClient();
        const prompt = `
          You are an advanced AI Priority Coach.
          Analyze the following deadline metadata to calculate a granular Priority Score (1-100) and provide tactical guidance.

          TASK DETAILS:
          - Title: "${deadline.title}"
          - Description: "${deadline.description || 'No description provided'}"
          - Category: "${deadline.category || 'General'}"
          - Initial Urgency Designation: "${deadline.urgencyLevel}"
          - Estimated Duration: ${deadline.estimatedTimeHours || 'Unspecified'} hours
          - Due At: "${deadline.dueAt}"
          - Current Time: "${new Date().toISOString()}"
          
          USER METRICS:
          - Previous Task Completion Rate: ${completionRate}% (derived from ${completedCount} completed out of ${totalCount} total deadlines)

          CRITERIA FOR SCORING:
          - Score 1-30 (Low priority): Ample time left, low urgency, short estimated duration.
          - Score 31-60 (Medium priority): Medium time pressure, or moderate duration.
          - Score 61-85 (High priority): Approaching deadline (< 3 days), or heavy work hours required.
          - Score 86-100 (Critical priority): Deadline is imminent (< 24 hours) or user is in active panic mode.
          
          Provide a JSON response representing the calculated priority and clear, motivating reasoning and the single best recommended next action.
        `;

        const response = await ai.models.generateContent({
          model: 'gemini-3.5-flash',
          contents: prompt,
          config: {
            systemInstruction: 'You are an elite productivity analysis engine. Your mission is to provide accurate, high-impact priority scores and tactical, unblocking guidance.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                priorityScore: { type: Type.INTEGER, description: 'Priority score from 1 to 100' },
                urgency: { type: Type.STRING, enum: ['low', 'medium', 'high', 'critical'], description: 'Calculated urgency band' },
                reasoning: { type: Type.STRING, description: 'Short, precise bulleted or text paragraph explaining why this score was given, citing the deadline, completion rate, and estimated duration.' },
                recommendedAction: { type: Type.STRING, description: 'One clear, extremely practical next step for the user.' }
              },
              required: ['priorityScore', 'urgency', 'reasoning', 'recommendedAction']
            }
          }
        });

        const text = response.text;
        if (text) {
          const parsed = safeParseJSON(text);
          analysis = {
            ...parsed,
            analyzedAt: new Date().toISOString()
          };
        } else {
          throw new Error("No response returned from Gemini API");
        }
      } catch (err: any) {
        console.warn("Gemini generatePriorityAnalysis failed, falling back to simulated analysis:", err.message || err);
        const daysLeft = (new Date(deadline.dueAt).getTime() - Date.now()) / (1000 * 60 * 60 * 24);
        let score = 50;
        let urgency: 'low' | 'medium' | 'high' | 'critical' = 'medium';
        
        if (daysLeft < 1 || deadline.urgencyLevel === 'panic') {
          score = 95;
          urgency = 'critical';
        } else if (daysLeft < 3 || deadline.urgencyLevel === 'high') {
          score = 82;
          urgency = 'high';
        } else if (daysLeft < 7 || deadline.urgencyLevel === 'medium') {
          score = 64;
          urgency = 'medium';
        } else {
          score = 28;
          urgency = 'low';
        }

        analysis = {
          priorityScore: score,
          urgency: urgency,
          reasoning: `Calculated from a remaining time of ${daysLeft > 0 ? Math.round(daysLeft * 24) : 0} hours, an estimated effort of ${deadline.estimatedTimeHours || 2} hours, urgency designation "${deadline.urgencyLevel}", and your current overall task completion rate of ${completionRate}%.`,
          recommendedAction: `Start with the first sprint "${deadline.subTasks[0]?.title || 'Research'}" immediately to build initial momentum. Set a 25-minute uninterrupted timer.`,
          analyzedAt: new Date().toISOString()
        };
      }
    }

    // Save back to the deadline
    const updated = await dbInstance.updateDeadline(deadline.id, { priorityAnalysis: analysis }, token);

    res.json({ success: true, data: updated });
  } catch (error) {
    console.error("Priority Analysis Error:", error);
    res.status(500).json({ success: false, error: (error as Error).message });
  }
};
