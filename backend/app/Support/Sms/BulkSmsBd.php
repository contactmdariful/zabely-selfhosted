<?php

namespace App\Support\Sms;

use Illuminate\Support\Facades\Http;

/** BulkSMSBD transport (https://bulksmsbd.net/api/smsapi), as used by the Edge Functions. */
final class BulkSmsBd
{
    public const URL = 'https://bulksmsbd.net/api/smsapi';

    /**
     * @param  bool  $strict  order-status-notification also requires HTTP 2xx and uses a 15 s timeout;
     *                        send-sms only looks at response_code and has no timeout of its own.
     * @return array{success: bool, response: mixed, error?: string}
     */
    public static function send(string $formattedPhone, string $message, string $apiKey, string $senderId, bool $strict = true): array
    {
        try {
            $res = Http::asForm()->timeout($strict ? 15 : 60)->post(self::URL, [
                'api_key' => $apiKey, 'senderid' => $senderId, 'number' => $formattedPhone, 'message' => $message,
            ]);
            $result = json_decode($res->body(), true, 512, JSON_THROW_ON_ERROR);
            $code = is_array($result) ? ($result['response_code'] ?? null) : null;
            $ok = $strict
                ? $res->successful() && in_array((float) $code, [202.0, 200.0], true) && is_numeric($code)
                : $code === 202 || $code === 200;
            if ($ok) {
                return ['success' => true, 'response' => $result];
            }

            return ['success' => false, 'response' => $result,
                'error' => (is_array($result) && ! empty($result['error_message'])) ? (string) $result['error_message'] : 'Failed with code: '.self::js($code)];
        } catch (\Throwable $e) {
            return ['success' => false, 'response' => null, 'error' => $e->getMessage() ?: 'Unknown error'];
        }
    }

    private static function js(mixed $v): string
    {
        return $v === null ? 'undefined' : (is_scalar($v) ? (string) $v : json_encode($v));
    }
}
