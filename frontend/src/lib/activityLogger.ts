import { supabase } from '@/integrations/supabase/client';

interface LogActivityParams {
  action: string;
  entityType: string;
  entityId?: string;
  details?: Record<string, any>;
}

export const logActivity = async ({ action, entityType, entityId, details }: LogActivityParams) => {
  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    // Get display name from team_profiles
    const { data: profile } = await supabase
      .from('team_profiles')
      .select('display_name')
      .eq('user_id', user.id)
      .single();

    await supabase.from('activity_logs' as any).insert({
      user_id: user.id,
      user_name: profile?.display_name || user.email || 'Unknown',
      action,
      entity_type: entityType,
      entity_id: entityId || null,
      details: details || {},
    });
  } catch (error) {
    console.error('Failed to log activity:', error);
  }
};
