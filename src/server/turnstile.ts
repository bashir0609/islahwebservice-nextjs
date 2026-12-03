export type ChallengeResult = 'valid' | 'invalid' | 'unavailable';
export function createTurnstileVerifier(secret: string | undefined, transport: typeof fetch = fetch) {
  return async (token: unknown): Promise<ChallengeResult> => {
    if (!secret) return 'unavailable';
    if (typeof token !== 'string' || !token || token.length > 2048) return 'invalid';
    try {
      const response = await transport('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
        method: 'POST', body: new URLSearchParams({ secret, response: token }),
        signal: AbortSignal.timeout(5000),
      });
      if (!response.ok) return 'unavailable';
      const result = await response.json();
      return result.success === true && ['islahwebservice.com', 'www.islahwebservice.com'].includes(result.hostname)
        && result.action === 'enquiry' ? 'valid' : 'invalid';
    } catch { return 'unavailable'; }
  };
}
