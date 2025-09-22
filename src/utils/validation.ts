import { Character, ResourceUpdate } from '../types';

export const validateEmail = (email: string): boolean => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
};

export const validatePassword = (password: string): { valid: boolean; message?: string } => {
  if (password.length < 6) {
    return { valid: false, message: 'Password must be at least 6 characters long' };
  }
  return { valid: true };
};

export const validateResourceUpdate = (update: ResourceUpdate): { valid: boolean; message?: string } => {
  for (const [resource, values] of Object.entries(update)) {
    if (values.current !== undefined && values.current < 0) {
      return { valid: false, message: `${resource.toUpperCase()} current cannot be negative` };
    }
    if (values.max !== undefined && values.max <= 0) {
      return { valid: false, message: `${resource.toUpperCase()} max must be positive` };
    }
    if (values.current !== undefined && values.max !== undefined && values.current > values.max) {
      return { valid: false, message: `${resource.toUpperCase()} current cannot exceed max` };
    }
  }
  return { valid: true };
};

export const validateCharacterStats = (character: Partial<Character>): { valid: boolean; message?: string } => {
  // Ability scores validation (1-100)
  const abilityScores = ['str', 'dex', 'con', 'int', 'wis', 'cha'] as const;
  for (const stat of abilityScores) {
    if (character[stat] !== undefined) {
      const value = character[stat]!;
      if (value < 1 || value > 100) {
        return { valid: false, message: `${stat.toUpperCase()} must be between 1 and 100` };
      }
    }
  }
  
  // Level validation
  if (character.level !== undefined && character.level < 1) {
    return { valid: false, message: 'Level must be at least 1' };
  }
  
  // Gold validation
  if (character.gold !== undefined && character.gold < 0) {
    return { valid: false, message: 'Gold cannot be negative' };
  }
  
  return { valid: true };
};

export const handleHexOverflow = (hexCurrent: number, hexMax: number): number => {
  return hexCurrent >= hexMax ? 0 : hexCurrent;
};