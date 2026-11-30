<?php

namespace App\Functions;

use App\Models\User;
use App\Support\Db\Rows;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Symfony\Component\HttpFoundation\Response;

/**
 * Port of supabase/functions/manage-team (Settings → Team). Super admins and admins only.
 * Fixed against the live code: "update" let an admin give anyone (themselves included) the super_admin
 * role — like "invite", only a super admin may hand it out now; and new profiles get the required
 * full_name (the live inserts left it out, so team members had no profile row).
 */
final class ManageTeam extends EdgeFunction
{
    public const ROLES = ['super_admin', 'admin', 'manager', 'staff', 'support', 'technical'];

    /** Columns team_profiles really has (the live code also sent address/designation/…, which fail). */
    private const PROFILE_COLUMNS = ['display_name', 'phone', 'avatar_url', 'full_name', 'is_active', 'updated_at'];

    public function cors(): array
    {
        return ['Access-Control-Allow-Headers' => 'authorization, x-client-info, apikey, content-type, cache-control, pragma, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version']
            + parent::CORS;
    }

    public function handle(Request $request, string $subpath): Response
    {
        try {
            if (! $request->header('Authorization')) {
                return $this->json(['error' => 'No authorization header'], 401);
            }
            $caller = $request->user();
            if (! $caller) {
                return $this->json(['error' => 'Unauthorized'], 401);
            }
            $roles = DB::table('user_roles')->where('user_id', $caller->id)->pluck('role')->all();
            $isSuper = in_array('super_admin', $roles, true);
            if (! $isSuper && ! in_array('admin', $roles, true)) {
                return $this->json(['error' => 'Only Super Admin or Admin can manage team'], 403);
            }
            $b = json_decode($request->getContent(), true, 512, JSON_THROW_ON_ERROR);
            $b = is_array($b) ? $b : [];
            $targetIsSuper = fn ($id) => DB::table('user_roles')->where('user_id', $id)->where('role', 'super_admin')->exists();

            switch ($b['action'] ?? null) {
                case 'invite':
                    $email = $b['email'] ?? null;
                    $password = $b['password'] ?? null;
                    $role = $b['role'] ?? null;
                    if (! $email || ! $password || ! $role) {
                        return $this->json(['error' => 'Email, password, and role are required'], 400);
                    }
                    if ($role === 'super_admin' && ! $isSuper) {
                        return $this->json(['error' => 'Only Super Admin can create Super Admin users'], 403);
                    }
                    if ($err = $this->badRole($role)) {
                        return $err;
                    }
                    if (! filter_var($email, FILTER_VALIDATE_EMAIL)) {
                        return $this->json(['error' => 'Unable to validate email address: invalid format'], 400);
                    }
                    if (mb_strlen((string) $password) < 6) {
                        return $this->json(['error' => 'Password should be at least 6 characters.'], 400);
                    }
                    if (User::whereRaw('lower(email) = ?', [strtolower($email)])->exists()) {
                        return $this->json(['error' => 'A user with this email address has already been registered'], 400);
                    }
                    $user = DB::transaction(function () use ($email, $password, $role, $b) {
                        $u = new User;
                        $u->forceFill(['email' => strtolower($email), 'password' => Hash::make((string) $password), 'email_verified_at' => now()])->save();
                        Rows::insert('user_roles', ['user_id' => $u->id, 'role' => $role]);
                        $name = ($b['display_name'] ?? null) ?: explode('@', $email)[0];
                        // full_name is required by the table; the live code left it out, so the profile was never saved.
                        Rows::insert('team_profiles', ['user_id' => $u->id, 'full_name' => $name, 'display_name' => $name, 'is_active' => true]);

                        return $u;
                    });

                    return $this->json(['success' => true, 'user_id' => $user->id]);

                case 'update':
                    $uid = $b['user_id'] ?? null;
                    if (! $uid) {
                        return $this->json(['error' => 'user_id is required'], 400);
                    }
                    $role = $b['role'] ?? null;
                    if ($role) {
                        if ($role === 'super_admin' && ! $isSuper) {
                            return $this->json(['error' => 'Only Super Admin can create Super Admin users'], 403);
                        }
                        if ($err = $this->badRole($role)) {
                            return $err;
                        }
                        DB::transaction(function () use ($uid, $role) {
                            DB::table('user_roles')->where('user_id', $uid)->where('role', '!=', 'super_admin')->delete();
                            if (! DB::table('user_roles')->where('user_id', $uid)->where('role', $role)->exists()) {
                                Rows::insert('user_roles', ['user_id' => $uid, 'role' => $role]);
                            }
                        });
                    }
                    $updates = [];
                    if (array_key_exists('is_active', $b)) {
                        $updates['is_active'] = $b['is_active'];
                    }
                    if (array_key_exists('display_name', $b)) {
                        $updates['display_name'] = $b['display_name'];
                    }
                    if ($updates !== []) {
                        $this->saveProfile($uid, $updates);
                    }

                    return $this->json(['success' => true]);

                case 'update_profile':
                    $uid = $b['user_id'] ?? null;
                    if (! $uid) {
                        return $this->json(['error' => 'user_id is required'], 400);
                    }
                    $updates = [];
                    foreach (['display_name', 'phone', 'address', 'designation', 'emergency_contact', 'notes', 'avatar_url'] as $k) {
                        if (array_key_exists($k, $b)) {
                            $updates[$k] = $b[$k];
                        }
                    }
                    foreach (array_keys($updates) as $k) {
                        if (! in_array($k, self::PROFILE_COLUMNS, true)) {
                            return $this->json(['error' => "Could not find the '$k' column of 'team_profiles' in the schema cache"], 400);
                        }
                    }
                    $this->saveProfile($uid, $updates);

                    return $this->json(['success' => true]);

                case 'reset_password':
                    $uid = $b['user_id'] ?? null;
                    $new = $b['new_password'] ?? null;
                    if (! $uid || ! $new) {
                        return $this->json(['error' => 'user_id and new_password are required'], 400);
                    }
                    if (mb_strlen((string) $new) < 6) {
                        return $this->json(['error' => 'Password must be at least 6 characters'], 400);
                    }
                    if ($targetIsSuper($uid) && ! $isSuper) {
                        return $this->json(['error' => 'Only Super Admin can reset Super Admin password'], 403);
                    }
                    $u = User::find($uid);
                    if (! $u) {
                        return $this->json(['error' => 'User not found'], 400);
                    }
                    $u->forceFill(['password' => Hash::make((string) $new)])->save();

                    return $this->json(['success' => true]);

                case 'update_email':
                    $uid = $b['user_id'] ?? null;
                    $new = $b['new_email'] ?? null;
                    if (! $uid || ! $new) {
                        return $this->json(['error' => 'user_id and new_email are required'], 400);
                    }
                    if ($targetIsSuper($uid) && ! $isSuper) {
                        return $this->json(['error' => 'Only Super Admin can change Super Admin email'], 403);
                    }
                    $u = User::find($uid);
                    if (! $u) {
                        return $this->json(['error' => 'User not found'], 400);
                    }
                    if (! filter_var($new, FILTER_VALIDATE_EMAIL)) {
                        return $this->json(['error' => 'Unable to validate email address: invalid format'], 400);
                    }
                    if (User::whereRaw('lower(email) = ?', [strtolower($new)])->where('id', '!=', $uid)->exists()) {
                        return $this->json(['error' => 'A user with this email address has already been registered'], 400);
                    }
                    $u->forceFill(['email' => strtolower($new), 'email_verified_at' => now()])->save();

                    return $this->json(['success' => true]);

                case 'remove':
                    $uid = $b['user_id'] ?? null;
                    if (! $uid) {
                        return $this->json(['error' => 'user_id is required'], 400);
                    }
                    if ($targetIsSuper($uid)) {
                        return $this->json(['error' => 'Cannot remove a Super Admin'], 403);
                    }
                    DB::table('user_roles')->where('user_id', $uid)->delete();
                    Rows::update('team_profiles', ['user_id' => $uid], ['is_active' => false]);

                    return $this->json(['success' => true]);

                case 'get_emails':
                    $ids = $b['user_ids'] ?? null;
                    if (! is_array($ids) || ! array_is_list($ids)) {
                        return $this->json(['error' => 'user_ids array is required'], 400);
                    }
                    $map = User::whereIn('id', array_filter($ids, 'is_string'))->whereNotNull('email')->pluck('email', 'id')->all();

                    return $this->json(['emails' => $map === [] ? new \stdClass : $map]);
            }

            return $this->json(['error' => 'Invalid action'], 400);
        } catch (\Throwable $e) {
            return $this->json(['error' => $e->getMessage()], 500);
        }
    }

    private function badRole(mixed $role): ?Response
    {
        return in_array($role, self::ROLES, true) ? null
            : $this->json(['error' => 'invalid input value for enum app_role: "'.(is_scalar($role) ? $role : '').'"'], 400);
    }

    private function saveProfile(string $uid, array $updates): void
    {
        $updates['updated_at'] ??= now('UTC')->format('Y-m-d H:i:s.u');
        if (DB::table('team_profiles')->where('user_id', $uid)->exists()) {
            Rows::update('team_profiles', ['user_id' => $uid], $updates);
        } else {
            $fallback = ($updates['display_name'] ?? null) ?: (string) (User::find($uid)?->email ?? '');
            Rows::insert('team_profiles', ['user_id' => $uid, 'full_name' => explode('@', $fallback)[0]] + $updates);
        }
    }
}
