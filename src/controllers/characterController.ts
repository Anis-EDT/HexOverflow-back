import { Request, Response } from 'express';
import { supabase } from '../config/database';
import { validateCharacterStats, validateResourceUpdate, handleHexOverflow } from '../utils/validation';
import { Character, ResourceUpdate, ApiError, AuthRequest } from '../types';

export const getCharacters = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.userId!;
    const userRole = req.userRole!;

    let query = supabase.from('characters').select('*');

    // Players only see their own characters
    if (userRole === 'player') {
      query = query.eq('user_id', userId);
    }
    // DMs and admins can see all characters

    const { data: characters, error } = await query.order('name');

    if (error) {
      throw error;
    }

    res.json({ characters });
  } catch (error) {
    console.error('Get characters error:', error);
    res.status(500).json({
      message: 'Failed to get characters',
      code: 'GET_CHARACTERS_FAILED'
    } as ApiError);
  }
};

export const getCharacter = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const userId = req.userId!;
    const userRole = req.userRole!;

    let query = supabase.from('characters').select('*').eq('id', id);

    // Players can only access their own characters unless the character is public
    if (userRole === 'player') {
      query = query.or(`user_id.eq.${userId},is_public.eq.true`);
    }

    const { data: character, error } = await query.single();

    if (error || !character) {
      res.status(404).json({
        message: 'Character not found',
        code: 'CHARACTER_NOT_FOUND'
      } as ApiError);
      return;
    }

    res.json({ character });
  } catch (error) {
    console.error('Get character error:', error);
    res.status(500).json({
      message: 'Failed to get character',
      code: 'GET_CHARACTER_FAILED'
    } as ApiError);
  }
};

export const createCharacter = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.userId!;
    const characterData = req.body;

    // Set user_id to the authenticated user
    characterData.user_id = userId;

    // Validate character stats
    const validation = validateCharacterStats(characterData);
    if (!validation.valid) {
      res.status(400).json({
        message: validation.message!,
        code: 'INVALID_CHARACTER_DATA'
      } as ApiError);
      return;
    }

    // Handle HEX overflow
    if (characterData.hex_current !== undefined && characterData.hex_max !== undefined) {
      characterData.hex_current = handleHexOverflow(characterData.hex_current, characterData.hex_max);
    }

    const { data: character, error } = await supabase
      .from('characters')
      .insert(characterData)
      .select('*')
      .single();

    if (error) {
      throw error;
    }

    res.status(201).json({ 
      message: 'Character created successfully',
      character 
    });
  } catch (error) {
    console.error('Create character error:', error);
    res.status(500).json({
      message: 'Failed to create character',
      code: 'CREATE_CHARACTER_FAILED'
    } as ApiError);
  }
};

export const updateCharacter = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const userId = req.userId!;
    const userRole = req.userRole!;
    const updateData = req.body;

    // Check ownership (players can only update their own characters, DMs can update any)
    if (userRole === 'player') {
      const { data: character } = await supabase
        .from('characters')
        .select('user_id')
        .eq('id', id)
        .single();

      if (!character || character.user_id !== userId) {
        res.status(403).json({
          message: 'You can only update your own characters',
          code: 'UNAUTHORIZED_UPDATE'
        } as ApiError);
        return;
      }
    }

    // Validate character stats
    const validation = validateCharacterStats(updateData);
    if (!validation.valid) {
      res.status(400).json({
        message: validation.message!,
        code: 'INVALID_CHARACTER_DATA'
      } as ApiError);
      return;
    }

    // Handle HEX overflow
    if (updateData.hex_current !== undefined && updateData.hex_max !== undefined) {
      updateData.hex_current = handleHexOverflow(updateData.hex_current, updateData.hex_max);
    }

    const { data: character, error } = await supabase
      .from('characters')
      .update(updateData)
      .eq('id', id)
      .select('*')
      .single();

    if (error) {
      throw error;
    }

    if (!character) {
      res.status(404).json({
        message: 'Character not found',
        code: 'CHARACTER_NOT_FOUND'
      } as ApiError);
      return;
    }

    res.json({ 
      message: 'Character updated successfully',
      character 
    });
  } catch (error) {
    console.error('Update character error:', error);
    res.status(500).json({
      message: 'Failed to update character',
      code: 'UPDATE_CHARACTER_FAILED'
    } as ApiError);
  }
};

export const updateCharacterResources = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const userId = req.userId!;
    const userRole = req.userRole!;
    const resourceUpdates: ResourceUpdate = req.body;

    // Check ownership
    if (userRole === 'player') {
      const { data: character } = await supabase
        .from('characters')
        .select('user_id')
        .eq('id', id)
        .single();

      if (!character || character.user_id !== userId) {
        res.status(403).json({
          message: 'You can only update your own characters',
          code: 'UNAUTHORIZED_UPDATE'
        } as ApiError);
        return;
      }
    }

    // Validate resource updates
    const validation = validateResourceUpdate(resourceUpdates);
    if (!validation.valid) {
      res.status(400).json({
        message: validation.message!,
        code: 'INVALID_RESOURCE_DATA'
      } as ApiError);
      return;
    }

    // Get current character data for HEX overflow check
    const { data: currentCharacter } = await supabase
      .from('characters')
      .select('hex_current, hex_max')
      .eq('id', id)
      .single();

    // Build update object
    const updateData: any = {};
    for (const [resource, values] of Object.entries(resourceUpdates)) {
      if (values.current !== undefined) {
        updateData[`${resource}_current`] = values.current;
      }
      if (values.max !== undefined) {
        updateData[`${resource}_max`] = values.max;
      }
    }

    // Handle HEX overflow
    if (updateData.hex_current !== undefined) {
      const hexMax = updateData.hex_max || currentCharacter?.hex_max || 5;
      updateData.hex_current = handleHexOverflow(updateData.hex_current, hexMax);
    }

    const { data: character, error } = await supabase
      .from('characters')
      .update(updateData)
      .eq('id', id)
      .select('*')
      .single();

    if (error) {
      throw error;
    }

    if (!character) {
      res.status(404).json({
        message: 'Character not found',
        code: 'CHARACTER_NOT_FOUND'
      } as ApiError);
      return;
    }

    res.json({ 
      message: 'Character resources updated successfully',
      character 
    });
  } catch (error) {
    console.error('Update character resources error:', error);
    res.status(500).json({
      message: 'Failed to update character resources',
      code: 'UPDATE_RESOURCES_FAILED'
    } as ApiError);
  }
};

export const deleteCharacter = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const userId = req.userId!;
    const userRole = req.userRole!;

    // Check ownership (players can only delete their own characters, DMs can delete any)
    if (userRole === 'player') {
      const { data: character } = await supabase
        .from('characters')
        .select('user_id')
        .eq('id', id)
        .single();

      if (!character || character.user_id !== userId) {
        res.status(403).json({
          message: 'You can only delete your own characters',
          code: 'UNAUTHORIZED_DELETE'
        } as ApiError);
        return;
      }
    }

    const { error } = await supabase
      .from('characters')
      .delete()
      .eq('id', id);

    if (error) {
      throw error;
    }

    res.json({ message: 'Character deleted successfully' });
  } catch (error) {
    console.error('Delete character error:', error);
    res.status(500).json({
      message: 'Failed to delete character',
      code: 'DELETE_CHARACTER_FAILED'
    } as ApiError);
  }
};

export const longRest = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const userId = req.userId!;
    const userRole = req.userRole!;

    // Check ownership
    if (userRole === 'player') {
      const { data: character } = await supabase
        .from('characters')
        .select('user_id')
        .eq('id', id)
        .single();

      if (!character || character.user_id !== userId) {
        res.status(403).json({
          message: 'You can only rest your own characters',
          code: 'UNAUTHORIZED_REST'
        } as ApiError);
        return;
      }
    }

    // ✅ FIXED: Get character's max values INCLUDING HP
    const { data: characterData, error: getError } = await supabase
      .from('characters')
      .select('hp_max, ap_max, mp_max, hex_current, hex_max')
      .eq('id', id)
      .single();

    if (getError || !characterData) {
      res.status(404).json({
        message: 'Character not found',
        code: 'CHARACTER_NOT_FOUND'
      } as ApiError);
      return;
    }

    // Extract values for clarity and type safety
    const { hp_max, ap_max, mp_max } = characterData;

    // ✅ FIXED: Update HP, AP and MP to max, keep HEX unchanged (homebrew rule)
    const { data: updatedCharacter, error: updateError } = await supabase
      .from('characters')
      .update({
        hp_current: hp_max,  // ✅ ADDED: Restore HP to maximum
        ap_current: ap_max,
        mp_current: mp_max
        // HEX stays the same on long rest (homebrew rule)
      })
      .eq('id', id)
      .select('*')
      .single();

    if (updateError) {
      throw updateError;
    }

    // Reset daily spell uses - First get all spells with daily limits
    const { data: spellsToReset } = await supabase
      .from('spells')
      .select('id, name, uses_per_day') // ✅ ADDED: Include name for better logging
      .eq('character_id', id)
      .not('uses_per_day', 'is', null);

    let spellsResetCount = 0;
    let spellsResetNames: string[] = [];

    // Reset each spell's daily uses to its max
    if (spellsToReset && spellsToReset.length > 0) {
      const spellUpdates = spellsToReset.map(spell => 
        supabase
          .from('spells')
          .update({ daily_uses_remaining: spell.uses_per_day })
          .eq('id', spell.id)
      );
      
      await Promise.all(spellUpdates);
      
      // ✅ ADDED: Track reset information for response
      spellsResetCount = spellsToReset.length;
      spellsResetNames = spellsToReset.map(spell => spell.name);
    }

    // ✅ ENHANCED: Better response with detailed information
    res.json({ 
      message: 'Long rest completed successfully',
      character: updatedCharacter,
      spellsReset: {
        count: spellsResetCount,
        spells: spellsResetNames
      },
      effects: {
        hp: `Restored to ${characterData.hp_max}`,
        ap: `Restored to ${characterData.ap_max}`,
        mp: `Restored to ${characterData.mp_max}`,
        hex: 'Unchanged (homebrew rule)',
        dailySpells: `${spellsResetCount} spells reset`
      }
    });

    // ✅ ADDED: Better logging for debugging
    console.log(`Long rest completed for character ${id}:`, {
      hp: `→ ${characterData.hp_max}`,
      ap: `→ ${characterData.ap_max}`,
      mp: `→ ${characterData.mp_max}`,
      spellsReset: spellsResetCount
    });

  } catch (error) {
    console.error('Long rest error:', error);
    res.status(500).json({
      message: 'Failed to complete long rest',
      code: 'LONG_REST_FAILED',
      error: process.env.NODE_ENV === 'development' ? error : undefined
    } as ApiError);
  }
};