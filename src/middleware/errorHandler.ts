import { Request, Response, NextFunction } from 'express';
import { ApiError } from '../types';

export const errorHandler = (
  err: any,
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  console.error('Error:', err);

  // Handle JWT errors
  if (err.name === 'JsonWebTokenError') {
    res.status(401).json({
      message: 'Invalid token',
      code: 'INVALID_TOKEN'
    } as ApiError);
    return;
  }

  if (err.name === 'TokenExpiredError') {
    res.status(401).json({
      message: 'Token expired',
      code: 'TOKEN_EXPIRED'
    } as ApiError);
    return;
  }

  // Handle Supabase errors
  if (err.code) {
    res.status(400).json({
      message: err.message || 'Database error',
      code: 'DATABASE_ERROR',
      details: err.details
    } as ApiError);
    return;
  }

  // Default error
  res.status(500).json({
    message: 'Internal server error',
    code: 'INTERNAL_ERROR'
  } as ApiError);
};