import { Request } from 'express';

export interface User {
  id: string;
  email: string;
  username: string;
  password_hash?: string;
  role: 'player' | 'dm' | 'admin';
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Character {
  id: string;
  user_id: string;
  campaign_id?: string;
  name: string;
  race?: string;
  class?: string;
  level: number;
  gold: number;
  age?: number;
  weight?: string;
  height?: string;
  is_public: boolean;
  dm_notes?: string;
  
  // Resources
  hp_current: number;
  hp_max: number;
  ap_current: number;
  ap_max: number;
  mp_current: number;
  mp_max: number;
  hex_current: number;
  hex_max: number;
  bonus_actions: number;
  
  // Ability Scores (1-100 scale)
  str: number;
  dex: number;
  con: number;
  int: number;
  wis: number;
  cha: number;
  
  // Combat Stats
  armor_class: number;
  initiative_mod: number;
  speed: number;
  save_dc: number;
  
  // Skills and Saves
  skills: Record<string, { value: number; proficient: boolean }>;
  saves: Record<string, { value: number; proficient: boolean }>;
  
  // Background
  personality_traits?: string;
  ideals?: string;
  bonds?: string;
  flaws?: string;
  background?: string;
  languages: string[];
  other_proficiencies: string[];
  
  created_at: string;
  updated_at: string;
}

export interface Spell {
  id: string;
  character_id: string;
  name: string;
  description?: string;
  spell_level: number;
  ap_cost: number;
  mp_cost: number;
  hex_cost: number;
  school_of_magic?: string;
  casting_time?: string;
  range?: string;
  duration?: string;
  damage_dice?: string;
  damage_type?: string;
  spell_type?: string;
  target_type?: string;
  is_concentration: boolean;
  is_ritual: boolean;
  is_passive: boolean;
  uses_per_day?: number;
  daily_uses_remaining?: number;
  created_at: string;
  updated_at: string;
}

export interface ResourceUpdate {
  hp?: { current?: number; max?: number };
  ap?: { current?: number; max?: number };
  mp?: { current?: number; max?: number };
  hex?: { current?: number; max?: number };
}

export interface ApiError {
  message: string;
  code: string;
  details?: any;
}

export interface AuthRequest extends Request {
  userId?: string;
  userRole?: string;
}