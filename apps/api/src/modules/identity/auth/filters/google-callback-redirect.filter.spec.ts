import { ArgumentsHost, Logger, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GoogleCallbackRedirectFilter } from './google-callback-redirect.filter';

/**
 * Both doubles record what they were handed into a typed local instead of being read back
 * out of `.mock.calls`, which the linter can only ever infer as `any` — and an assertion
 * against a named string reads better when it fails.
 */
function httpHost(headersSent = false) {
  let redirectedTo = '';
  const redirect = (url: string) => {
    redirectedTo = url;
  };
  const host = {
    getType: () => 'http',
    switchToHttp: () => ({ getResponse: () => ({ redirect, headersSent }) }),
  } as unknown as ArgumentsHost;
  return { host, landedOn: () => redirectedTo };
}

function filterFor(appBaseUrl?: string) {
  const config = { get: () => appBaseUrl } as unknown as ConfigService;
  return new GoogleCallbackRedirectFilter(config);
}

describe('GoogleCallbackRedirectFilter', () => {
  let logged: string[];
  let warn: jest.SpyInstance;

  beforeEach(() => {
    logged = [];
    warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation((message) => {
        logged.push(String(message));
      });
  });

  afterEach(() => jest.restoreAllMocks());

  it('returns a failed Google sign-in to the form it came from', () => {
    const { host, landedOn } = httpHost();
    filterFor('https://tcmfoundation.org').catch(
      new UnauthorizedException('Invalid or expired sign-in request'),
      host,
    );
    expect(landedOn()).toBe(
      'https://tcmfoundation.org/admin/login?error=google_sign_in_failed',
    );
  });

  it('keeps the documented local fallback when APP_BASE_URL is unset', () => {
    const { host, landedOn } = httpHost();
    filterFor(undefined).catch(new Error('token exchange failed'), host);
    expect(landedOn()).toBe(
      'http://localhost:3000/admin/login?error=google_sign_in_failed',
    );
  });

  it('never writes over a response that has already started', () => {
    const { host, landedOn } = httpHost(true);
    filterFor('http://localhost:3000').catch(new Error('boom'), host);
    expect(landedOn()).toBe('');
  });

  it('leaves a non-HTTP context alone', () => {
    let written = '';
    const host = {
      getType: () => 'rpc',
      switchToHttp: () => ({
        getResponse: () => ({
          redirect: () => {
            written = 'written';
          },
        }),
      }),
    } as unknown as ArgumentsHost;
    filterFor('http://localhost:3000').catch(new Error('boom'), host);
    expect(written).toBe('');
    expect(logged).toEqual([]);
  });

  // The reason this filter exists is that a Passport failure carries whatever Google's
  // token endpoint said in its message. None of that may reach the address bar or the log.
  it('logs the failure class only, never the message it was handed', () => {
    class TokenError extends Error {
      constructor() {
        super(
          'code=4/secret_authorization_code&redirect_uri=http://localhost:3000',
        );
      }
    }
    const { host, landedOn } = httpHost();
    filterFor('http://localhost:3000').catch(new TokenError(), host);
    const logLines = logged.join('\n');
    expect(landedOn()).not.toContain('secret_authorization_code');
    expect(logLines).toContain('TokenError');
    expect(logLines).not.toContain('secret_authorization_code');
    expect(warn).toHaveBeenCalledTimes(1);
  });
});
