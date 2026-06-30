/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Request, Response, NextFunction } from 'express';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getAuth, DecodedIdToken } from 'firebase-admin/auth';
import firebaseConfig from '../../firebase-applet-config.json';

// Initialize firebase-admin modularly and safely
if (getApps().length === 0) {
  initializeApp({
    projectId: firebaseConfig.projectId,
  });
}

export interface AuthenticatedRequest extends Request {
  user?: DecodedIdToken;
  userId?: string;
}

export async function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ success: false, error: 'Authorization header missing or invalid. Format: Bearer <token>' });
      return;
    }

    const token = authHeader.split('Bearer ')[1];
    if (!token) {
      res.status(401).json({ success: false, error: 'Authorization token not provided.' });
      return;
    }

    // Verify token using firebase-admin Auth
    const decodedToken = await getAuth().verifyIdToken(token);
    
    // Attach user and userId to request
    req.user = decodedToken;
    req.userId = decodedToken.uid;
    (req as any).userToken = token;
    
    next();
  } catch (error: any) {
    console.error('Auth Middleware Error verifying ID token:', error.message || error);
    res.status(401).json({ success: false, error: 'Unauthorized: Invalid token session.' });
  }
}
