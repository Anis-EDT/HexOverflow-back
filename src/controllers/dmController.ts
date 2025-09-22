import { Request, Response } from 'express';
import { supabase } from '../config/database';
import { ApiError, AuthRequest } from '../types';

export const getAllCharacters = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userRole = req.userRole!;

    // Only DMs and admins can access this endpoint
    if (userRole !== 'dm' && userRole !== 'admin') {
      res.status(403).json({
        message: 'Only DMs can access all characters',
        code: 'INSUFFICIENT_PERMISSIONS'
      } as ApiError);
      return;
    }

    const { data: characters, error } = await supabase
      .from('characters')
      .select(`
        *,
        users!inner(username, email)
      `)
      .order('name');

    if (error) {
      throw error;
    }

    res.json({ characters });
  } catch (error) {
    console.error('Get all characters error:', error);
    res.status(500).json({
      message: 'Failed to get characters',
      code: 'GET_CHARACTERS_FAILED'
    } as ApiError);
  }
};

export const getCharacterForDM = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const userRole = req.userRole!;

    // Only DMs and admins can access this endpoint
    if (userRole !== 'dm' && userRole !== 'admin') {
      res.status(403).json({
        message: 'Only DMs can access character details',
        code: 'INSUFFICIENT_PERMISSIONS'
      } as ApiError);
      return;
    }

    const { data: character, error } = await supabase
      .from('characters')
      .select(`
        *,
        users!inner(username, email),
        spells(*),
        inventory(*)
      `)
      .eq('id', id)
      .single();

    if (error || !character) {
      res.status(404).json({
        message: 'Character not found',
        code: 'CHARACTER_NOT_FOUND'
      } as ApiError);
      return;
    }

    res.json({ character });
  } catch (error) {
    console.error('Get character for DM error:', error);
    res.status(500).json({
      message: 'Failed to get character',
      code: 'GET_CHARACTER_FAILED'
    } as ApiError);
  }
};

export const getInitiativeTracker = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userRole = req.userRole!;

    // Only DMs and admins can manage initiative
    if (userRole !== 'dm' && userRole !== 'admin') {
      res.status(403).json({
        message: 'Only DMs can access initiative tracker',
        code: 'INSUFFICIENT_PERMISSIONS'
      } as ApiError);
      return;
    }

    const { data: initiative, error } = await supabase
      .from('initiative_tracker')
      .select(`
        *,
        characters!inner(
          name,
          hp_current,
          hp_max,
          ap_current,
          ap_max,
          mp_current,
          mp_max,
          hex_current,
          hex_max
        )
      `)
      .order('turn_order', { ascending: true });

    if (error) {
      throw error;
    }

    res.json({ initiative });
  } catch (error) {
    console.error('Get initiative tracker error:', error);
    res.status(500).json({
      message: 'Failed to get initiative tracker',
      code: 'GET_INITIATIVE_FAILED'
    } as ApiError);
  }
};

export const addToInitiative = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { characterId, initiativeRoll } = req.body;
    const userRole = req.userRole!;

    // Only DMs and admins can manage initiative
    if (userRole !== 'dm' && userRole !== 'admin') {
      res.status(403).json({
        message: 'Only DMs can manage initiative',
        code: 'INSUFFICIENT_PERMISSIONS'
      } as ApiError);
      return;
    }

    // Get character data
    const { data: character, error: characterError } = await supabase
      .from('characters')
      .select('name')
      .eq('id', characterId)
      .single();

    if (characterError || !character) {
      res.status(404).json({
        message: 'Character not found',
        code: 'CHARACTER_NOT_FOUND'
      } as ApiError);
      return;
    }

    // Calculate turn order based on initiative roll (higher = earlier)
    const { data: existingInitiative } = await supabase
      .from('initiative_tracker')
      .select('turn_order')
      .gte('initiative_roll', initiativeRoll)
      .order('initiative_roll', { ascending: false });

    const turnOrder = existingInitiative ? existingInitiative.length + 1 : 1;

    const { data: newInitiative, error } = await supabase
      .from('initiative_tracker')
      .insert({
        character_id: characterId,
        character_name: character.name,
        initiative_roll: initiativeRoll,
        turn_order: turnOrder
      })
      .select('*')
      .single();

    if (error) {
      throw error;
    }

    res.status(201).json({ 
      message: 'Character added to initiative',
      initiative: newInitiative 
    });
  } catch (error) {
    console.error('Add to initiative error:', error);
    res.status(500).json({
      message: 'Failed to add to initiative',
      code: 'ADD_INITIATIVE_FAILED'
    } as ApiError);
  }
};

export const nextTurn = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userRole = req.userRole!;

    // Only DMs and admins can manage initiative
    if (userRole !== 'dm' && userRole !== 'admin') {
      res.status(403).json({
        message: 'Only DMs can advance turns',
        code: 'INSUFFICIENT_PERMISSIONS'
      } as ApiError);
      return;
    }

    // Get current turn
    const { data: currentTurn } = await supabase
      .from('initiative_tracker')
      .select('*')
      .eq('is_current_turn', true)
      .single();

    // Get all initiative entries ordered by turn
    const { data: allInitiative, error: getAllError } = await supabase
      .from('initiative_tracker')
      .select('*')
      .order('turn_order', { ascending: true });

    if (getAllError || !allInitiative || allInitiative.length === 0) {
      res.status(400).json({
        message: 'No initiative tracker found',
        code: 'NO_INITIATIVE'
      } as ApiError);
      return;
    }

    let nextTurnIndex = 0;
    if (currentTurn) {
      const currentIndex = allInitiative.findIndex(entry => entry.id === currentTurn.id);
      nextTurnIndex = (currentIndex + 1) % allInitiative.length;
    }

    // Clear all current turns
    await supabase
      .from('initiative_tracker')
      .update({ is_current_turn: false })
      .eq('is_current_turn', true);

    // Set next turn
    const { error: setTurnError } = await supabase
      .from('initiative_tracker')
      .update({ is_current_turn: true })
      .eq('id', allInitiative[nextTurnIndex].id);

    if (setTurnError) {
      throw setTurnError;
    }

    // Get updated initiative
    const { data: updatedInitiative } = await supabase
      .from('initiative_tracker')
      .select('*')
      .order('turn_order', { ascending: true });

    res.json({ 
      message: 'Turn advanced successfully',
      initiative: updatedInitiative 
    });
  } catch (error) {
    console.error('Next turn error:', error);
    res.status(500).json({
      message: 'Failed to advance turn',
      code: 'NEXT_TURN_FAILED'
    } as ApiError);
  }
};

export const clearInitiative = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userRole = req.userRole!;

    // Only DMs and admins can manage initiative
    if (userRole !== 'dm' && userRole !== 'admin') {
      res.status(403).json({
        message: 'Only DMs can clear initiative',
        code: 'INSUFFICIENT_PERMISSIONS'
      } as ApiError);
      return;
    }

    const { error } = await supabase
      .from('initiative_tracker')
      .delete()
      .neq('id', '00000000-0000-0000-0000-000000000000'); // Delete all

    if (error) {
      throw error;
    }

    res.json({ message: 'Initiative tracker cleared successfully' });
  } catch (error) {
    console.error('Clear initiative error:', error);
    res.status(500).json({
      message: 'Failed to clear initiative',
      code: 'CLEAR_INITIATIVE_FAILED'
    } as ApiError);
  }
};