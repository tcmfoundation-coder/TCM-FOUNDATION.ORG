import { ArgumentsHost, Catch, ExceptionFilter, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Response } from 'express';

/**
 * The Google callback is a browser navigation, not an API call, so its failures have to
 * land somewhere a person can act on. Three of them did not:
 *
 *  - an expired or replayed `state` (the guard's 401),
 *  - an authorization code that aged out, was revoked, or was never issued — Passport's
 *    token exchange throws here, and `AuthGuard` rethrows it as a 500 *before* the
 *    controller's own try/catch can run, which is why the redirects in `googleCallback`
 *    only ever covered failures inside `loginWithGoogle`,
 *  - a provider that has stopped being configured (the guard's 503).
 *
 * All of them are transient and self-serviceable, so all three return to sign-in with the
 * generic reason the form already knows how to phrase. The specific failure is logged
 * server-side by class name only — no code, no state, no token — because which one it was
 * depends on values the caller supplied, and the message shown is the same either way.
 *
 * Scope is this one route. Every other auth endpoint is called by `api-client` and needs
 * its real status code to stay a status code.
 */
@Catch()
export class GoogleCallbackRedirectFilter implements ExceptionFilter {
  private readonly logger = new Logger(GoogleCallbackRedirectFilter.name);

  constructor(private readonly config: ConfigService) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    if (host.getType() !== 'http') return;
    const res = host.switchToHttp().getResponse<Response>();
    const kind =
      exception instanceof Error ? exception.constructor.name : 'non-error';
    this.logger.warn(`Google sign-in callback aborted (${kind})`);
    // A guard may have finished the response — clearing the state cookie is one — and
    // writing over a committed response turns a redirect into a crashed request.
    if (res.headersSent) return;
    const appBaseUrl =
      this.config.get<string>('APP_BASE_URL') ?? 'http://localhost:3000';
    res.redirect(`${appBaseUrl}/admin/login?error=google_sign_in_failed`);
  }
}
