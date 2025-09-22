import { Request, Response } from 'express';
import { supabase } from '../config/database';
import { hashPassword, comparePassword, generateToken } from '../utils/auth';
import { validateEmail, validatePassword } from '../utils/validation';
import { User, ApiError } from '../types';

export const register = async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, username, password, role = 'player' } = req.body;

    // Validation
    if (!email || !username || !password) {
      res.status(400).json({
        message: 'Email, username, and password are required',
        code: 'MISSING_FIELDS'
      } as ApiError);
      return;
    }

    if (!validateEmail(email)) {
      res.status(400).json({
        message: 'Invalid email format',
        code: 'INVALID_EMAIL'
      } as ApiError);
      return;
    }

    const passwordValidation = validatePassword(password);
    if (!passwordValidation.valid) {
      res.status(400).json({
        message: passwordValidation.message!,
        code: 'INVALID_PASSWORD'
      } as ApiError);
      return;
    }

    // Check if user already exists
    const { data: existingUser } = await supabase
      .from('users')
      .select('id')
      .or(`email.eq.${email},username.eq.${username}`)
      .single();

    if (existingUser) {
      res.status(409).json({
        message: 'User with this email or username already exists',
        code: 'USER_EXISTS'
      } as ApiError);
      return;
    }

    // Hash password and create user
    const passwordHash = await hashPassword(password);
    
    const { data: newUser, error } = await supabase
      .from('users')
      .insert({
        email,
        username,
        password_hash: passwordHash,
        role
      })
      .select('id, email, username, role, is_active, created_at')
      .single();

    if (error) {
      throw error;
    }

    // Generate token
    const token = generateToken(newUser.id, newUser.role);

    res.status(201).json({
      message: 'User created successfully',
      user: newUser,
      token
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({
      message: 'Failed to create user',
      code: 'REGISTRATION_FAILED'
    } as ApiError);
  }
};

export const login = async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      res.status(400).json({
        message: 'Email and password are required',
        code: 'MISSING_FIELDS'
      } as ApiError);
      return;
    }

    // Find user by email
    const { data: user, error } = await supabase
      .from('users')
      .select('id, email, username, password_hash, role, is_active')
      .eq('email', email)
      .single();

    if (error || !user) {
      res.status(401).json({
        message: 'Invalid email or password',
        code: 'INVALID_CREDENTIALS'
      } as ApiError);
      return;
    }

    if (!user.is_active) {
      res.status(401).json({
        message: 'Account is disabled',
        code: 'ACCOUNT_DISABLED'
      } as ApiError);
      return;
    }

    // Verify password
    const isValidPassword = await comparePassword(password, user.password_hash);
    if (!isValidPassword) {
      res.status(401).json({
        message: 'Invalid email or password',
        code: 'INVALID_CREDENTIALS'
      } as ApiError);
      return;
    }

    // Generate token
    const token = generateToken(user.id, user.role);

    // Return user without password
    const { password_hash, ...userWithoutPassword } = user;

    res.json({
      message: 'Login successful',
      user: userWithoutPassword,
      token
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({
      message: 'Login failed',
      code: 'LOGIN_FAILED'
    } as ApiError);
  }
};

export const me = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = (req as any).userId;

    const { data: user, error } = await supabase
      .from('users')
      .select('id, email, username, role, is_active, created_at, updated_at')
      .eq('id', userId)
      .single();

    if (error || !user) {
      res.status(404).json({
        message: 'User not found',
        code: 'USER_NOT_FOUND'
      } as ApiError);
      return;
    }

    res.json({ user });
  } catch (error) {
    console.error('Get user error:', error);
    res.status(500).json({
      message: 'Failed to get user',
      code: 'GET_USER_FAILED'
    } as ApiError);
  }
};