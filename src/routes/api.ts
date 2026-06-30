/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Router } from 'express';
import { requireAuth } from '../middleware/authMiddleware';
import {
  getDeadlines,
  getDeadlineById,
  createDeadline,
  updateDeadline,
  updateSubTaskStatus,
  updateActiveSubTask,
  deleteDeadline,
} from '../controllers/deadlineController';
import {
  generateActionPlan,
  triggerPanicRescue,
  getCopilotSuggestion,
  generateTaskBreakdown,
  generatePriorityAnalysis,
} from '../controllers/aiController';
import {
  getSchedules,
  getScheduleByDate,
  saveSchedule,
  deleteSchedule,
  optimizeSchedule,
} from '../controllers/scheduleController';
import {
  getCoachHistory,
  generateCoachSession,
  deleteCoachSession,
} from '../controllers/coachController';

const router = Router();

// Secure all API router endpoints
router.use(requireAuth);

// AI Coach REST APIs
router.get('/ai-coach/history', getCoachHistory);
router.post('/ai-coach/session', generateCoachSession);
router.delete('/ai-coach/session/:id', deleteCoachSession);

// Schedules REST APIs
router.get('/schedules', getSchedules);
router.get('/schedules/:date', getScheduleByDate);
router.post('/schedules', saveSchedule);
router.delete('/schedules/:id', deleteSchedule);
router.post('/ai/optimize-schedule', optimizeSchedule);

// Deadlines REST APIs
router.get('/deadlines', getDeadlines);
router.get('/deadlines/:id', getDeadlineById);
router.post('/deadlines', createDeadline);
router.put('/deadlines/:id', updateDeadline);
router.delete('/deadlines/:id', deleteDeadline);

// Subtask specific status and selection updates
router.put('/deadlines/:deadlineId/tasks/:subTaskId', updateSubTaskStatus);
router.put('/deadlines/:deadlineId/active-task', updateActiveSubTask);

// AI Engine Integrations
router.post('/ai/action-plan', generateActionPlan);
router.post('/ai/panic-rescue', triggerPanicRescue);
router.post('/ai/copilot', getCopilotSuggestion);
router.post('/ai/breakdown-task', generateTaskBreakdown);
router.post('/ai/priority-analysis', generatePriorityAnalysis);

export default router;

