import { Request, Response, NextFunction } from 'express';
import { verifyToken } from '../utils/auth';
import { ApiError, AuthRequest } from '../types';

export const authenticateToken = (req: AuthRequest, res: Response, next: NextFunction): void => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

  if (!token) {
    res.status(401).json({ 
      message: 'Access token required',
      code: 'MISSING_TOKEN'
    } as ApiError);
    return;
  }

  try {
    const { userId, role } = verifyToken(token);
    req.userId = userId;
    req.userRole = role;
    next();
  } catch (error) {
    res.status(403).json({
      message: 'Invalid or expired token',
      code: 'INVALID_TOKEN'
    } as ApiError);
    return;
  }
};

export const requireRole = (roles: string[]) => {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.userRole || !roles.includes(req.userRole)) {
      res.status(403).json({
        message: 'Insufficient permissions',
        code: 'INSUFFICIENT_PERMISSIONS'
      } as ApiError);
      return;
    }
    next();
  };
};