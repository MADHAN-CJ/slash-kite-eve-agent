import type { Instrumentation } from 'next';

/**
 * Server error tracking for errors Next catches itself (go-live 6.2): server-component render
 * failures, server actions, route handlers that throw without our errorResponse wrapper. Route
 * handlers that DO use errorResponse report through lib/server/report-error.ts instead.
 * Only the route pattern is sent (e.g. /chat/[id]) — never the concrete path, query or headers.
 */
export const onRequestError: Instrumentation.onRequestError = async (error, _request, context) => {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  const { captureServerError } = await import('./agent/lib/analytics');
  await captureServerError(error, {
    where: `next.${context.routeType}`,
    route: context.routePath,
    render_source: context.renderSource,
  });
};
