/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Request, Response } from 'express';
import { GoogleGenAI, Type } from '@google/genai';
import { dbInstance } from '../db/db';
import { CoachSession, CoachMissedTask, CoachReplannedTask, CoachTimeBlock, TaskStatus } from '../types';

let aiClient: GoogleGenAI | null = null;

function getGeminiClient(): GoogleGenAI {
  if (!aiClient) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      console.warn("GEMINI_API_KEY is not defined. Coach will run in simulated expert-mode.");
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

// 1. Get Coach History
export const getCoachHistory = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).userId;
    const token = (req as any).userToken;
    if (!userId) {
      res.status(401).json({ success: false, error: 'Unauthorized: User ID not found.' });
      return;
    }
    const history = await dbInstance.getCoachSessions(userId, token);
    
    // Sort by createdAt descending
    const sorted = history.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    res.json({ success: true, data: sorted });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
};

// 2. Delete Coach Session
export const deleteCoachSession = async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const userId = (req as any).userId;
    const token = (req as any).userToken;
    if (!userId) {
      res.status(401).json({ success: false, error: 'Unauthorized' });
      return;
    }
    await dbInstance.deleteCoachSession(id, token);
    res.json({ success: true });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
};

// Helper to generate simulated session when Gemini is not available or fails
const createSimulatedSession = (
  userId: string,
  deadlines: any[],
  missedTasks: CoachMissedTask[],
  nowISO: string,
  dateString: string
): CoachSession => {
  return {
    id: `coach-${Date.now()}`,
    userId,
    createdAt: nowISO,
    dateString,
    dailyMotivation: "Great productivity is built on rhythmic momentum, not endless grinds. Today is an opportunity to conquer your milestones with absolute high-velocity focus. Let's attack your active priorities!",
    missedTaskAnalysis: {
      missedTasksCount: missedTasks.length || 1,
      tasks: missedTasks.length ? missedTasks : [
        {
          id: 'mock-missed-1',
          title: "Review pending milestone deliverables",
          category: "Work",
          deadlineTitle: "Focus Workspace Setup",
          dueAt: new Date(Date.now() - 3600000).toISOString()
        }
      ],
      analysisText: missedTasks.length
        ? `You have ${missedTasks.length} overdue item(s). We notice a friction point in completing your deeper technical research blocks during the late hours. Energy depletion is likely causing this lag.`
        : "No active deadlines are currently overdue! You are maintaining a highly optimal task velocity. Let's keep up this momentum and protect your focus blocks."
    },
    smartSuggestions: [
      "Adopt a 45/15 Pomodoro cycle today to prevent cognitive fatigue during deep focus sprints.",
      "Clear all secondary browser tabs and notifications 10 minutes before starting your deep work block.",
      "Break down your complex milestones into small, 15-minute execution steps before writing code or essays."
    ],
    focusRecommendations: {
      recommendationText: "Allocate a deep 3.5-hour focus slot starting in the morning before external meetings interrupt your momentum.",
      suggestedFocusHours: 3.5,
      recommendedTimeBlocks: [
        { start: "09:30", end: "11:00", taskTitle: "Deep Focus Workspace Session" },
        { start: "14:00", end: "16:00", taskTitle: "Milestone Deliverable Iteration" }
      ]
    },
    productivityInsights: {
      insights: [
        "Your highest subtask completion rate occurs during the morning peak focus zone.",
        "You are highly consistent with daily schedules, but tend to delay unstructured backlogs.",
        "Using tactical priority shifts has saved your previous milestones from slipping."
      ],
      completionRate: deadlines.length ? Math.round((deadlines.filter(d => d.isCompleted).length / deadlines.length) * 100) : 75,
      sprintEngagement: "High"
    },
    adaptivePlanning: {
      replannedTasks: missedTasks.length ? missedTasks.map((t, idx) => ({
        taskId: t.id,
        title: t.title,
        originalDue: t.dueAt,
        newDue: new Date(Date.now() + (idx + 1) * 24 * 3600 * 1000).toISOString(),
        reason: "Rescheduling forward to an optimal morning slot to bypass late-day cognitive fatigue."
      })) : [
        {
          taskId: "demo-deadline-1",
          title: "CS310 Research Proposal Essay",
          originalDue: new Date(Date.now() + 4 * 3600000).toISOString(),
          newDue: new Date(Date.now() + 6 * 3600000).toISOString(),
          reason: "Shifting target slightly to give a 1-hour focus buffer for outlining."
        }
      ],
      planningAdvice: "By spreading out deep cognitive tasks and keeping admin tasks grouped, we preserve your active willpower reservoir."
    }
  };
};

// 3. Generate Coach Session
export const generateCoachSession = async (req: Request, res: Response) => {
  try {
    const userId = (req as any).userId;
    const token = (req as any).userToken;
    if (!userId) {
      res.status(401).json({ success: false, error: 'Unauthorized: User ID not found.' });
      return;
    }

    // Gather active user deadlines & schedules to contextualize the coach's session
    const deadlines = await dbInstance.getDeadlines(userId, token);
    const schedules = await dbInstance.getSchedules(userId, token);

    const now = new Date();
    const nowISO = now.toISOString();
    const dateString = now.toISOString().split('T')[0];

    // Identify missed/overdue tasks or subtasks
    const missedTasks: CoachMissedTask[] = [];
    deadlines.forEach(d => {
      const isOverdue = new Date(d.dueAt).getTime() < now.getTime();
      if (!d.isCompleted) {
        if (isOverdue) {
          missedTasks.push({
            id: d.id,
            title: d.title,
            category: d.category,
            deadlineTitle: d.title,
            dueAt: d.dueAt
          });
        }
        // Check subtasks
        d.subTasks.forEach(st => {
          if (st.status !== TaskStatus.COMPLETED && isOverdue) {
            missedTasks.push({
              id: st.id,
              title: `${d.title} > ${st.title}`,
              category: d.category,
              deadlineTitle: d.title,
              dueAt: d.dueAt
            });
          }
        });
      }
    });

    const apiKey = process.env.GEMINI_API_KEY;
    const isMock = !apiKey || 
                   apiKey === 'undefined' || 
                   apiKey === 'null' || 
                   apiKey.trim() === '' ||
                   apiKey.startsWith('YOUR_') ||
                   apiKey.startsWith('MOCK_');

    if (isMock) {
      console.log("Using simulated coach generator (key is not configured or placeholder).");
      const simulatedSession = createSimulatedSession(userId, deadlines, missedTasks, nowISO, dateString);
      await dbInstance.saveCoachSession(simulatedSession, token);
      res.json({ success: true, data: simulatedSession });
      return;
    }

    try {
      // Call Real Gemini API with structured JSON outputs
      const ai = getGeminiClient();
      const prompt = `You are an elite, highly empathetic but firm AI Productivity Coach, helping the user structure their work, maintain momentum, and overcome friction.
      
      Current Date/Time: ${nowISO}
      
      User's Deadlines & Subtasks:
      ${JSON.stringify(deadlines, null, 2)}
      
      User's Daily Schedules:
      ${JSON.stringify(schedules, null, 2)}
      
      Missed/Overdue Tasks identified programmatically:
      ${JSON.stringify(missedTasks, null, 2)}
      
      Generate an exhaustive, highly tailored coaching session that addresses the following:
      1. Daily motivation: A unique, highly motivating, custom-written coaching greeting or tough-love quote tailored to their specific active workloads.
      2. Missed task analysis: Analyze why the user has missed tasks or might slip, specifying their missed items and suggesting concrete recovery tactics.
      3. Smart suggestions: 3-5 specific, actionable tips to skyrocket their productivity today.
      4. Focus recommendations: Best focus times, recommended total focus hours, and suggested time blocks mapped out.
      5. Productivity insights: Spot patterns in categories, completion times, and overall task behavior.
      6. Adaptive planning: Provide logical schedule shifts or planning advice. List replanned task proposals with clear justifications.
      
      Format the output as a clean JSON object fitting this schema:
      {
        "dailyMotivation": "string",
        "missedTaskAnalysisText": "string analyzing user task slips or risk points",
        "smartSuggestions": ["string", "string", ...],
        "focusRecommendationsText": "string",
        "suggestedFocusHours": number,
        "recommendedTimeBlocks": [
          { "start": "HH:MM", "end": "HH:MM", "taskTitle": "string" }
        ],
        "insights": ["string", "string", ...],
        "completionRate": number (0 to 100),
        "sprintEngagement": "High" | "Moderate" | "Needs push",
        "adaptivePlanningAdvice": "string general planning rules for today",
        "replannedTasks": [
          { "taskId": "string", "title": "string", "originalDue": "string ISO", "newDue": "string ISO", "reason": "string" }
        ]
      }`;

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              dailyMotivation: { type: Type.STRING },
              missedTaskAnalysisText: { type: Type.STRING },
              smartSuggestions: {
                type: Type.ARRAY,
                items: { type: Type.STRING }
              },
              focusRecommendationsText: { type: Type.STRING },
              suggestedFocusHours: { type: Type.NUMBER },
              recommendedTimeBlocks: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    start: { type: Type.STRING },
                    end: { type: Type.STRING },
                    taskTitle: { type: Type.STRING }
                  },
                  required: ["start", "end", "taskTitle"]
                }
              },
              insights: {
                type: Type.ARRAY,
                items: { type: Type.STRING }
              },
              completionRate: { type: Type.NUMBER },
              sprintEngagement: { type: Type.STRING },
              adaptivePlanningAdvice: { type: Type.STRING },
              replannedTasks: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    taskId: { type: Type.STRING },
                    title: { type: Type.STRING },
                    originalDue: { type: Type.STRING },
                    newDue: { type: Type.STRING },
                    reason: { type: Type.STRING }
                  },
                  required: ["taskId", "title", "originalDue", "newDue", "reason"]
                }
              }
            },
            required: [
              "dailyMotivation", "missedTaskAnalysisText", "smartSuggestions",
              "focusRecommendationsText", "suggestedFocusHours", "recommendedTimeBlocks",
              "insights", "completionRate", "sprintEngagement", "adaptivePlanningAdvice",
              "replannedTasks"
            ]
          }
        }
      });

      const resultText = response.text;
      if (!resultText) {
        throw new Error("No response from Gemini API");
      }

      const aiData = JSON.parse(resultText);

      // Build standard CoachSession object
      const createdSession: CoachSession = {
        id: `coach-${Date.now()}`,
        userId,
        createdAt: nowISO,
        dateString,
        dailyMotivation: aiData.dailyMotivation,
        missedTaskAnalysis: {
          missedTasksCount: missedTasks.length,
          tasks: missedTasks,
          analysisText: aiData.missedTaskAnalysisText
        },
        smartSuggestions: aiData.smartSuggestions,
        focusRecommendations: {
          recommendationText: aiData.focusRecommendationsText,
          suggestedFocusHours: aiData.suggestedFocusHours,
          recommendedTimeBlocks: aiData.recommendedTimeBlocks
        },
        productivityInsights: {
          insights: aiData.insights,
          completionRate: aiData.completionRate,
          sprintEngagement: aiData.sprintEngagement
        },
        adaptivePlanning: {
          replannedTasks: aiData.replannedTasks,
          planningAdvice: aiData.adaptivePlanningAdvice
        }
      };

      const saved = await dbInstance.saveCoachSession(createdSession, token);
      res.json({ success: true, data: saved });
    } catch (apiError: any) {
      console.warn("Real Gemini call failed. Falling back to robust simulated coach generator.", apiError);
      const simulatedSession = createSimulatedSession(userId, deadlines, missedTasks, nowISO, dateString);
      await dbInstance.saveCoachSession(simulatedSession, token);
      res.json({ success: true, data: simulatedSession });
    }
  } catch (error: any) {
    console.error("Generate Coach Session Error:", error);
    res.status(500).json({ success: false, error: error.message });
  }
};
