import { Request, Response } from 'express';
import { supabase } from '../config/database';
import { ApiError, AuthRequest } from '../types';

export const getInventory = async (req: AuthRequest, res: Response): Promise<void> => {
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
          message: 'You can only access inventory for your own characters',
          code: 'UNAUTHORIZED_ACCESS'
        } as ApiError);
        return;
      }
    }

    const { data: inventory, error } = await supabase
      .from('inventory')
      .select('*')
      .eq('character_id', characterId)
      .order('name', { ascending: true });

    if (error) {
      throw error;
    }

    res.json({ inventory });
  } catch (error) {
    console.error('Get inventory error:', error);
    res.status(500).json({
      message: 'Failed to get inventory',
      code: 'GET_INVENTORY_FAILED'
    } as ApiError);
  }
};

export const createInventoryItem = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { characterId } = req.params;
    const userId = req.userId!;
    const userRole = req.userRole!;
    const itemData = req.body;

    // Check character ownership
    if (userRole === 'player') {
      const { data: character } = await supabase
        .from('characters')
        .select('user_id')
        .eq('id', characterId)
        .single();

      if (!character || character.user_id !== userId) {
        res.status(403).json({
          message: 'You can only add items to your own characters',
          code: 'UNAUTHORIZED_CREATE'
        } as ApiError);
        return;
      }
    }

    // Set character_id
    itemData.character_id = characterId;

    // Validate required fields
    if (!itemData.name) {
      res.status(400).json({
        message: 'Item name is required',
        code: 'MISSING_ITEM_NAME'
      } as ApiError);
      return;
    }

    // Validate potion consistency
    if (itemData.is_potion && (!itemData.potion_type || !itemData.potion_percentage)) {
      res.status(400).json({
        message: 'Potion type and percentage are required for potions',
        code: 'INVALID_POTION_DATA'
      } as ApiError);
      return;
    }

    const { data: item, error } = await supabase
      .from('inventory')
      .insert(itemData)
      .select('*')
      .single();

    if (error) {
      throw error;
    }

    res.status(201).json({ 
      message: 'Item created successfully',
      item 
    });
  } catch (error) {
    console.error('Create inventory item error:', error);
    res.status(500).json({
      message: 'Failed to create inventory item',
      code: 'CREATE_ITEM_FAILED'
    } as ApiError);
  }
};

export const updateInventoryItem = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const userId = req.userId!;
    const userRole = req.userRole!;
    const updateData = req.body;

    // Check item ownership through character
    if (userRole === 'player') {
      const { data: itemWithCharacter } = await supabase
        .from('inventory')
        .select('character_id, characters!inner(user_id)')
        .eq('id', id)
        .single();

      if (!itemWithCharacter || (itemWithCharacter.characters as any).user_id !== userId) {
        res.status(403).json({
          message: 'You can only update items for your own characters',
          code: 'UNAUTHORIZED_UPDATE'
        } as ApiError);
        return;
      }
    }

    const { data: item, error } = await supabase
      .from('inventory')
      .update(updateData)
      .eq('id', id)
      .select('*')
      .single();

    if (error) {
      throw error;
    }

    if (!item) {
      res.status(404).json({
        message: 'Item not found',
        code: 'ITEM_NOT_FOUND'
      } as ApiError);
      return;
    }

    res.json({ 
      message: 'Item updated successfully',
      item 
    });
  } catch (error) {
    console.error('Update inventory item error:', error);
    res.status(500).json({
      message: 'Failed to update inventory item',
      code: 'UPDATE_ITEM_FAILED'
    } as ApiError);
  }
};

export const deleteInventoryItem = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const userId = req.userId!;
    const userRole = req.userRole!;

    // Check item ownership through character
    if (userRole === 'player') {
      const { data: itemWithCharacter } = await supabase
        .from('inventory')
        .select('character_id, characters!inner(user_id)')
        .eq('id', id)
        .single();

      if (!itemWithCharacter || (itemWithCharacter.characters as any).user_id !== userId) {
        res.status(403).json({
          message: 'You can only delete items for your own characters',
          code: 'UNAUTHORIZED_DELETE'
        } as ApiError);
        return;
      }
    }

    const { error } = await supabase
      .from('inventory')
      .delete()
      .eq('id', id);

    if (error) {
      throw error;
    }

    res.json({ message: 'Item deleted successfully' });
  } catch (error) {
    console.error('Delete inventory item error:', error);
    res.status(500).json({
      message: 'Failed to delete inventory item',
      code: 'DELETE_ITEM_FAILED'
    } as ApiError);
  }
};

export const usePotion = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { characterId } = req.params;
    const { potionId } = req.body;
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
          message: 'You can only use potions for your own characters',
          code: 'UNAUTHORIZED_USE'
        } as ApiError);
        return;
      }
    }

    // Get potion data
    const { data: potion, error: potionError } = await supabase
      .from('inventory')
      .select('*')
      .eq('id', potionId)
      .eq('character_id', characterId)
      .eq('is_potion', true)
      .single();

    if (potionError || !potion) {
      res.status(404).json({
        message: 'Potion not found',
        code: 'POTION_NOT_FOUND'
      } as ApiError);
      return;
    }

    if (potion.quantity <= 0) {
      res.status(400).json({
        message: 'No potions remaining',
        code: 'NO_POTIONS_REMAINING'
      } as ApiError);
      return;
    }

    // Get character data
    const { data: character, error: characterError } = await supabase
      .from('characters')
      .select('hp_current, hp_max, ap_current, ap_max, mp_current, mp_max')
      .eq('id', characterId)
      .single();

    if (characterError || !character) {
      res.status(404).json({
        message: 'Character not found',
        code: 'CHARACTER_NOT_FOUND'
      } as ApiError);
      return;
    }

    // Calculate healing based on potion type and percentage
    let newValue = 0;
    let maxValue = 0;
    let currentValue = 0;

    switch (potion.potion_type) {
      case 'hp':
        maxValue = character.hp_max;
        currentValue = character.hp_current;
        break;
      case 'ap':
        maxValue = character.ap_max;
        currentValue = character.ap_current;
        break;
      case 'mp':
        maxValue = character.mp_max;
        currentValue = character.mp_current;
        break;
      default:
        res.status(400).json({
          message: 'Invalid potion type',
          code: 'INVALID_POTION_TYPE'
        } as ApiError);
        return;
    }

    // Calculate healing amount
    const healingAmount = Math.round((maxValue * potion.potion_percentage) / 100);
    newValue = Math.min(currentValue + healingAmount, maxValue);

    // Update character resource
    const updateData: any = {};
    updateData[`${potion.potion_type}_current`] = newValue;

    const { error: characterUpdateError } = await supabase
      .from('characters')
      .update(updateData)
      .eq('id', characterId);

    if (characterUpdateError) {
      throw characterUpdateError;
    }

    // CRITICAL FIX: Handle potion quantity properly
    let updatedItem = null;
    
    if (potion.quantity === 1) {
      // Delete the potion if this was the last one
      const { error: potionDeleteError } = await supabase
        .from('inventory')
        .delete()
        .eq('id', potionId);

      if (potionDeleteError) {
        throw potionDeleteError;
      }
      // updatedItem remains null to indicate deletion
    } else {
      // Decrement quantity if more remain
      const newQuantity = potion.quantity - 1;
      const newTotalValue = newQuantity * potion.unit_price;
      
      const { data: updated, error: potionUpdateError } = await supabase
        .from('inventory')
        .update({ 
          quantity: newQuantity,
          total_value: newTotalValue
        })
        .eq('id', potionId)
        .select()
        .single();

      if (potionUpdateError) {
        throw potionUpdateError;
      }
      
      updatedItem = updated;
    }

    // Get updated character data
    const { data: updatedCharacter } = await supabase
      .from('characters')
      .select('*')
      .eq('id', characterId)
      .single();

    res.json({ 
      message: 'Potion used successfully',
      character: updatedCharacter,
      item: updatedItem, // null if deleted, updated item if quantity decremented
      healing: {
        type: potion.potion_type,
        amount: healingAmount,
        before: currentValue,
        after: newValue
      }
    });
  } catch (error) {
    console.error('Use potion error:', error);
    res.status(500).json({
      message: 'Failed to use potion',
      code: 'USE_POTION_FAILED'
    } as ApiError);
  }
};