import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

const JWT_SECRET = process.env.JWT_SECRET || 'Mt9GlzbIiRLLKVVWP6nZSjA27DluVFMOVCfdAtX8msyAIK3bX+GaW1LQAppRMCPWaJTpgqnDeoE1HfsTM+zlyQ==';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '604800'; // 1 week default

export const hashPassword = async (password: string): Promise<string> => {
  const saltRounds = 12;
  return bcrypt.hash(password, saltRounds);
};

export const comparePassword = async (password: string, hash: string): Promise<boolean> => {
  return bcrypt.compare(password, hash);
};

export const generateToken = (userId: string, role: string): string => {
  return jwt.sign(
    { userId, role },
    JWT_SECRET,
    { expiresIn: parseInt(JWT_EXPIRES_IN) } // Convert to number
  );
};

export const verifyToken = (token: string): { userId: string; role: string } => {
  const decoded = jwt.verify(token, JWT_SECRET) as any;
  return { userId: decoded.userId, role: decoded.role };
};