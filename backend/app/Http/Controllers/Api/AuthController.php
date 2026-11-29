<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Support\Auth\PasswordCheck;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;

/**
 * Email + password login for admin/staff (replaces supabase.auth.signInWithPassword).
 * Returns a Sanctum bearer token; the frontend client stores it like the Supabase session.
 */
class AuthController extends Controller
{
    public function login(Request $request): JsonResponse
    {
        $data = $request->validate([
            'email' => ['required', 'string', 'email', 'max:255'],
            'password' => ['required', 'string', 'max:200'],
        ]);
        $email = mb_strtolower(trim($data['email']));
        $throttle = 'login:'.$email.'|'.$request->ip();
        if (RateLimiter::tooManyAttempts($throttle, 8)) {
            return response()->json(['message' => 'Too many attempts. Try again in a minute.'], 429);
        }

        $user = User::whereRaw('lower(email) = ?', [$email])->first();
        if (! $user || $user->isBanned() || ! PasswordCheck::verify($user, $data['password'])) {
            RateLimiter::hit($throttle, 60);

            return response()->json(['message' => 'Invalid login credentials'], 401);
        }
        RateLimiter::clear($throttle);

        $user->forceFill(['last_sign_in_at' => now('UTC')])->saveQuietly();
        $token = $user->createToken('admin', ['*'], now()->addDays(30))->plainTextToken;

        return response()->json(['token' => $token, 'user' => $this->userPayload($user)]);
    }

    public function me(Request $request): JsonResponse
    {
        return response()->json(['user' => $this->userPayload($request->user())]);
    }

    public function logout(Request $request): JsonResponse
    {
        $request->user()->currentAccessToken()?->delete();

        return response()->json(['ok' => true]);
    }

    public function changePassword(Request $request): JsonResponse
    {
        $data = $request->validate(['password' => ['required', 'string', 'min:8', 'max:200']]);
        $user = $request->user();
        $user->forceFill(['password' => Hash::make($data['password'])])->save();
        // Sign out every other device, keep this one.
        $current = $user->currentAccessToken()?->id;
        $user->tokens()->when($current, fn ($q) => $q->where('id', '!=', $current))->delete();

        return response()->json(['ok' => true]);
    }

    private function userPayload(User $user): array
    {
        return [
            'id' => $user->id,
            'email' => $user->email,
            'phone' => $user->phone,
            'user_metadata' => $user->user_metadata ?? (object) [],
        ] + $user->access()->toArray();
    }
}
