import { Request, Response } from 'express';
import { supabase } from '../config/database';
import { Spell, ApiError, AuthRequest } from '../types';
import { handleHexOverflow } from '../utils/validation';

export const getSpells = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { characterId } = req.params;
    const userId = req.userId!;
    const userRole = req.userRole!;

    // Check character access
    if (userRole === 'player') {
      const { data: character } = await supabase
        .from('characters')
        .select('user_id')
        .eq('id', characterId)
        .single();

      if (!character || character.user_id !== userId) {
        res.status(403).json({
          message: 'You can only access spells for your own characters',
          code: 'UNAUTHORIZED_ACCESS'
        } as ApiError);
        return;
      }
    }

    const { data: spells, error } = await supabase
      .from('spells')
      .select('*')
      .eq('character_id', characterId)
      .order('spell_level', { ascending: true })
      .order('name', { ascending: true });

    if (error) {
      throw error;
    }

    res.json({ spells });
  } catch (error) {
    console.error('Get spells error:', error);
    res.status(500).json({
      message: 'Failed to get spells',
      code: 'GET_SPELLS_FAILED'
    } as ApiError);
  }
};

export const createSpell = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { characterId } = req.params;
    const userId = req.userId!;
    const userRole = req.userRole!;
    const spellData = req.body;

    // Check character ownership
    if (userRole === 'player') {
      const { data: character } = await supabase
        .from('characters')
        .select('user_id')
        .eq('id', characterId)
        .single();

      if (!character || character.user_id !== userId) {
        res.status(403).json({
          message: 'You can only create spells for your own characters',
          code: 'UNAUTHORIZED_CREATE'
        } as ApiError);
        return;
      }
    }

    // Set character_id
    spellData.character_id = characterId;

    // Validate required fields
    if (!spellData.name) {
      res.status(400).json({
        message: 'Spell name is required',
        code: 'MISSING_SPELL_NAME'
      } as ApiError);
      return;
    }

    // Set daily_uses_remaining to uses_per_day if specified
    if (spellData.uses_per_day !== undefined && spellData.uses_per_day !== null) {
      spellData.daily_uses_remaining = spellData.uses_per_day;
    }

    const { data: spell, error } = await supabase
      .from('spells')
      .insert(spellData)
      .select('*')
      .single();

    if (error) {
      throw error;
    }

    res.status(201).json({ 
      message: 'Spell created successfully',
      spell 
    });
  } catch (error) {
    console.error('Create spell error:', error);
    res.status(500).json({
      message: 'Failed to create spell',
      code: 'CREATE_SPELL_FAILED'
    } as ApiError);
  }
};

export const updateSpell = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const userId = req.userId!;
    const userRole = req.userRole!;
    const updateData = req.body;

    // Check spell ownership through character
    if (userRole === 'player') {
      const { data: spellWithCharacter } = await supabase
        .from('spells')
        .select('character_id, characters!inner(user_id)')
        .eq('id', id)
        .single();

      if (!spellWithCharacter || (spellWithCharacter.characters as any).user_id !== userId) {
        res.status(403).json({
          message: 'You can only update spells for your own characters',
          code: 'UNAUTHORIZED_UPDATE'
        } as ApiError);
        return;
      }
    }

    const { data: spell, error } = await supabase
      .from('spells')
      .update(updateData)
      .eq('id', id)
      .select('*')
      .single();

    if (error) {
      throw error;
    }

    if (!spell) {
      res.status(404).json({
        message: 'Spell not found',
        code: 'SPELL_NOT_FOUND'
      } as ApiError);
      return;
    }

    res.json({ 
      message: 'Spell updated successfully',
      spell 
    });
  } catch (error) {
    console.error('Update spell error:', error);
    res.status(500).json({
      message: 'Failed to update spell',
      code: 'UPDATE_SPELL_FAILED'
    } as ApiError);
  }
};

export const deleteSpell = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const userId = req.userId!;
    const userRole = req.userRole!;

    // Check spell ownership through character
    if (userRole === 'player') {
      const { data: spellWithCharacter } = await supabase
        .from('spells')
        .select('character_id, characters!inner(user_id)')
        .eq('id', id)
        .single();

      if (!spellWithCharacter || (spellWithCharacter.characters as any).user_id !== userId) {
        res.status(403).json({
          message: 'You can only delete spells for your own characters',
          code: 'UNAUTHORIZED_DELETE'
        } as ApiError);
        return;
      }
    }

    const { error } = await supabase
      .from('spells')
      .delete()
      .eq('id', id);

    if (error) {
      throw error;
    }

    res.json({ message: 'Spell deleted successfully' });
  } catch (error) {
    console.error('Delete spell error:', error);
    res.status(500).json({
      message: 'Failed to delete spell',
      code: 'DELETE_SPELL_FAILED'
    } as ApiError);
  }
};

export const castSpell = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { characterId } = req.params;
    const { spellId } = req.body;
    const userId = req.userId!;
    const userRole = req.userRole!;

    // Check character ownership
    if (userRole === 'player') {
      const { data: character } = await supabase
        .from('characters')
        .select('user_id')
        .eq('id', characterId)
        .single();

      if (!character || character.user_id !== userId) {
        res.status(403).json({
          message: 'You can only cast spells for your own characters',
          code: 'UNAUTHORIZED_CAST'
        } as ApiError);
        return;
      }
    }

    // Get spell and character data
    const { data: spell, error: spellError } = await supabase
      .from('spells')
      .select('*')
      .eq('id', spellId)
      .eq('character_id', characterId)
      .single();

    if (spellError || !spell) {
      res.status(404).json({
        message: 'Spell not found',
        code: 'SPELL_NOT_FOUND'
      } as ApiError);
      return;
    }

    const { data: character, error: characterError } = await supabase
      .from('characters')
      .select('ap_current, mp_current, hex_current, hex_max')
      .eq('id', characterId)
      .single();

    if (characterError || !character) {
      res.status(404).json({
        message: 'Character not found',
        code: 'CHARACTER_NOT_FOUND'
      } as ApiError);
      return;
    }

    // Check daily uses
    if (spell.uses_per_day !== null && spell.daily_uses_remaining !== null) {
      if (spell.daily_uses_remaining <= 0) {
        res.status(400).json({
          message: 'Spell has no daily uses remaining',
          code: 'NO_DAILY_USES'
        } as ApiError);
        return;
      }
    }

    // Check resource availability
    if (character.ap_current < spell.ap_cost) {
      res.status(400).json({
        message: 'Insufficient AP to cast this spell',
        code: 'INSUFFICIENT_AP'
      } as ApiError);
      return;
    }

    if (character.mp_current < spell.mp_cost) {
      res.status(400).json({
        message: 'Insufficient MP to cast this spell',
        code: 'INSUFFICIENT_MP'
      } as ApiError);
      return;
    }

    // Calculate new resource values
    const newAp = character.ap_current - spell.ap_cost;
    const newMp = character.mp_current - spell.mp_cost;
    const newHex = handleHexOverflow(
      character.hex_current + spell.hex_cost, 
      character.hex_max
    );

    // Update character resources
    const { error: characterUpdateError } = await supabase
      .from('characters')
      .update({
        ap_current: newAp,
        mp_current: newMp,
        hex_current: newHex
      })
      .eq('id', characterId);

    if (characterUpdateError) {
      throw characterUpdateError;
    }

    // Update daily uses if applicable
    if (spell.uses_per_day !== null && spell.daily_uses_remaining !== null) {
      const { error: spellUpdateError } = await supabase
        .from('spells')
        .update({
          daily_uses_remaining: spell.daily_uses_remaining - 1
        })
        .eq('id', spellId);

      if (spellUpdateError) {
        throw spellUpdateError;
      }
    }

    // Log spell usage
    await supabase
      .from('spell_usage_log')
      .insert({
        character_id: characterId,
        spell_id: spellId,
        ap_spent: spell.ap_cost,
        mp_spent: spell.mp_cost,
        hex_gained: spell.hex_cost,
        ap_before: character.ap_current,
        mp_before: character.mp_current,
        hex_before: character.hex_current,
        ap_after: newAp,
        mp_after: newMp,
        hex_after: newHex
      });

    // Get updated character data
    const { data: updatedCharacter } = await supabase
      .from('characters')
      .select('*')
      .eq('id', characterId)
      .single();

    res.json({ 
      message: 'Spell cast successfully',
      character: updatedCharacter,
      spell: {
        ...spell,
        daily_uses_remaining: spell.uses_per_day !== null ? 
          (spell.daily_uses_remaining! - 1) : null
      }
    });
  } catch (error) {
    console.error('Cast spell error:', error);
    res.status(500).json({
      message: 'Failed to cast spell',
      code: 'CAST_SPELL_FAILED'
    } as ApiError);
  }
};