<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Str;
use Tests\TestCase;

class AuthTest extends TestCase
{
    use RefreshDatabase;

    /** A user exactly as imported from Supabase: GoTrue "$2a$" bcrypt hash. */
    private function supabaseUser(string $email = 'admin@zabely.com', string $password = 'Secret123'): User
    {
        $hash = '$2a$'.substr(password_hash($password, PASSWORD_BCRYPT, ['cost' => 4]), 4);
        $id = (string) Str::uuid();
        DB::table('users')->insert(['id' => $id, 'email' => $email, 'password' => $hash]);

        return User::findOrFail($id);
    }

    private function role(User $u, string $role): void
    {
        DB::table('user_roles')->insert(['id' => (string) Str::uuid(), 'user_id' => $u->id, 'role' => $role]);
    }

    private function perm(string $key): void
    {
        DB::table('permissions')->insert(['id' => (string) Str::uuid(), 'key' => $key]);
    }

    public function test_imported_supabase_password_logs_in_and_is_upgraded(): void
    {
        $u = $this->supabaseUser();
        $res = $this->postJson('/api/auth/login', ['email' => 'Admin@Zabely.com', 'password' => 'Secret123']);
        $res->assertOk()->assertJsonStructure(['token', 'user' => ['id', 'email', 'roles', 'permissions']]);

        $stored = DB::table('users')->where('id', $u->id)->value('password');
        $this->assertStringStartsWith('$2y$', $stored);
        $this->assertTrue(Hash::check('Secret123', $stored));
        // and logs in again with the upgraded hash
        $this->postJson('/api/auth/login', ['email' => 'admin@zabely.com', 'password' => 'Secret123'])->assertOk();
    }

    public function test_wrong_password_and_unknown_email_are_rejected_the_same_way(): void
    {
        $this->supabaseUser();
        $this->postJson('/api/auth/login', ['email' => 'admin@zabely.com', 'password' => 'nope'])
            ->assertStatus(401)->assertJson(['message' => 'Invalid login credentials']);
        $this->postJson('/api/auth/login', ['email' => 'ghost@zabely.com', 'password' => 'nope'])
            ->assertStatus(401)->assertJson(['message' => 'Invalid login credentials']);
    }

    public function test_banned_user_cannot_log_in(): void
    {
        $u = $this->supabaseUser();
        DB::table('users')->where('id', $u->id)->update(['banned_until' => now()->addYear()]);
        $this->postJson('/api/auth/login', ['email' => 'admin@zabely.com', 'password' => 'Secret123'])->assertStatus(401);
    }

    public function test_login_is_rate_limited(): void
    {
        $this->supabaseUser();
        for ($i = 0; $i < 8; $i++) {
            $this->postJson('/api/auth/login', ['email' => 'admin@zabely.com', 'password' => 'bad']);
        }
        $this->postJson('/api/auth/login', ['email' => 'admin@zabely.com', 'password' => 'Secret123'])->assertStatus(429);
    }

    public function test_super_admin_gets_every_permission(): void
    {
        $this->perm('orders.view');
        $this->perm('products.edit');
        $u = $this->supabaseUser();
        $this->role($u, 'super_admin');
        $this->assertSame(['orders.view', 'products.edit'], $u->access()->permissions);
    }

    public function test_role_permissions_plus_grants_minus_revokes(): void
    {
        foreach (['orders.view', 'orders.edit', 'reports.view', 'products.edit'] as $p) {
            $this->perm($p);
        }
        $u = $this->supabaseUser();
        $this->role($u, 'staff');
        foreach (['orders.view', 'orders.edit'] as $p) {
            DB::table('role_permissions')->insert(['id' => (string) Str::uuid(), 'role' => 'staff', 'permission_key' => $p]);
        }
        DB::table('user_permissions')->insert(['id' => (string) Str::uuid(), 'user_id' => $u->id, 'permission_key' => 'reports.view', 'override_type' => 'grant']);
        DB::table('user_permissions')->insert(['id' => (string) Str::uuid(), 'user_id' => $u->id, 'permission' => 'orders.edit', 'override_type' => 'revoke']);

        $access = $u->access();
        $this->assertSame(['staff'], $access->roles);
        $this->assertSame(['orders.view', 'reports.view'], $access->permissions);
        $this->assertTrue($access->isStaff());
        $this->assertFalse($access->can('orders.edit'));
    }

    public function test_me_logout_and_staff_gate(): void
    {
        Route::middleware(['auth:sanctum', 'staff'])->get('/api/_test/staff', fn () => ['ok' => true]);
        Route::middleware(['auth:sanctum', 'permission:orders.view'])->get('/api/_test/perm', fn () => ['ok' => true]);

        $u = $this->supabaseUser();
        $token = $this->postJson('/api/auth/login', ['email' => 'admin@zabely.com', 'password' => 'Secret123'])->json('token');
        $auth = ['Authorization' => 'Bearer '.$token];

        $this->getJson('/api/auth/me', $auth)->assertOk()->assertJsonPath('user.roles', []);
        $this->getJson('/api/_test/staff', $auth)->assertStatus(403);   // customer account: no role

        $this->role($u, 'staff');
        $this->app['auth']->forgetGuards();
        $this->getJson('/api/_test/staff', $auth)->assertOk();
        $this->getJson('/api/_test/perm', $auth)->assertStatus(403);    // staff without that permission

        $this->postJson('/api/auth/logout', [], $auth)->assertOk();
        $this->app['auth']->forgetGuards();
        $this->getJson('/api/auth/me', $auth)->assertStatus(401);
    }

    public function test_change_password_signs_out_other_devices(): void
    {
        $this->supabaseUser();
        $login = fn () => $this->postJson('/api/auth/login', ['email' => 'admin@zabely.com', 'password' => 'Secret123'])->json('token');
        $phone = $login();
        $laptop = $login();
        $this->postJson('/api/auth/password', ['password' => 'NewSecret456'], ['Authorization' => 'Bearer '.$laptop])->assertOk();

        $this->app['auth']->forgetGuards();
        $this->getJson('/api/auth/me', ['Authorization' => 'Bearer '.$phone])->assertStatus(401);
        $this->app['auth']->forgetGuards();
        $this->getJson('/api/auth/me', ['Authorization' => 'Bearer '.$laptop])->assertOk();
        $this->postJson('/api/auth/login', ['email' => 'admin@zabely.com', 'password' => 'NewSecret456'])->assertOk();
    }
}
