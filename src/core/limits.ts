// Cloudflare's free Workers plan stops a request that does too much: more than 50 outside requests
// (the 51st throws "Too many subrequests") or more CPU time than allowed (HTTP 503, "error code:
// 1102", from Cloudflare, before our code can answer). Both mean the site has outgrown the free
// plan for that action; the editor says so plainly instead of showing a bare error.
export const FREE_PLAN_CODE = 'free-plan-limit';
export const FREE_PLAN_MESSAGE = "This site has outgrown Cloudflare's free plan for this action. Upgrading to Workers Paid costs $5 a month for your whole Cloudflare account and lifts the limit.";
export const FREE_PLAN_HELP = 'https://pagestack.dev/docs/deploy/staying-free/';

/** A thrown error or a response body that means a free-plan limit was hit. */
export function hitFreePlanLimit(text: string): boolean {
  return /Too many subrequests/i.test(text) || /^\s*error code: 1102\b/.test(text) || text.includes(FREE_PLAN_CODE);
}
