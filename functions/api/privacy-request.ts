// Cloudflare Pages Function: POST /api/privacy-request.
// Logic lives in src/lib/privacy-request.ts (tested there).
import { handlePrivacyRequest, type Env } from '../../src/lib/privacy-request.ts';

export const onRequestPost = ({ request, env }: { request: Request; env: Env }) => handlePrivacyRequest(request, env);
