import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';

const ROLE_LABELS: [string, string][] = [
  ['super_admin', 'Super Admin'],
  ['admin', 'Admin'],
  ['manager', 'Store Manager'],
  ['support', 'Support'],
  ['technical', 'Technical'],
];

/**
 * The signed-in team member's display name, role label and avatar for the admin header.
 * The name comes from Team → Members (team_profiles, readable by admins), then the sign-up
 * metadata, then the e-mail address.
 */
export function useAdminProfile() {
  const { user, userRoles, isAdmin, isSuperAdmin } = useAuth();
  const canReadProfiles = isAdmin || isSuperAdmin;

  const { data: profile } = useQuery({
    queryKey: ['admin-own-profile', user?.id],
    enabled: !!user && canReadProfiles,
    staleTime: 10 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('team_profiles')
        .select('display_name, avatar_url')
        .eq('user_id', user!.id)
        .maybeSingle();
      if (error) return null;
      return data as { display_name: string | null; avatar_url: string | null } | null;
    },
  });

  const meta = (user?.user_metadata || {}) as { display_name?: string; full_name?: string; name?: string };
  const email = user?.email || '';
  const name = profile?.display_name || meta.display_name || meta.full_name || meta.name || email.split('@')[0] || 'Admin';
  const role = ROLE_LABELS.find(([key]) => userRoles.includes(key))?.[1] || 'Team Member';
  const initials = name
    .split(/[\s._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join('') || 'AD';

  return { name, email, role, initials, avatarUrl: profile?.avatar_url || null };
}
