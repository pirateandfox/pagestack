import { describe, expect, it } from 'vitest';
import { FREE_PLAN_CODE, hitFreePlanLimit } from '../src/core/limits';

describe('free-plan limits', () => {
  it('recognises both ways Cloudflare stops a request, as measured', () => {
    expect(hitFreePlanLimit('Error: Too many subrequests by single Worker invocation. To configure this limit, refer to https://developers.cloudflare.com/workers/wrangler/configuration/#limits')).toBe(true);
    expect(hitFreePlanLimit('error code: 1102')).toBe(true);
    expect(hitFreePlanLimit(JSON.stringify({ error: 'x', code: FREE_PLAN_CODE }))).toBe(true);
  });
  it('leaves other errors alone', () => {
    expect(hitFreePlanLimit('{"error":"GitHub did not answer (502)"}')).toBe(false);
    expect(hitFreePlanLimit('error code: 1101')).toBe(false);
  });
});
