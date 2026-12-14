import { clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server';
import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import createIntlMiddleware from 'next-intl/middleware';
import { preferredType } from '@/lib/agent/accept';
import { appendLinkHeader, appendVaryAccept } from '@/lib/agent/http';
import { buildAgentNotFoundMarkdown } from '@/lib/agent/not-found-markdown';
import {
  classifyPathname,
  isUnprefixedKnownPath,
  markdownPathForClassification,
  markdownSourcePathname,
  supportsMarkdownRepresentation,
} from '@/lib/agent/paths';
import { routing } from './i18n/routing';
import { isValidClerkKey } from './lib/auth/clerk-key';

const handleI18nRouting = createIntlMiddleware(routing);

const isProtectedRoute = createRouteMatcher(['/:locale/dashboard(.*)']);

const MARKDOWN_PRODUCES = ['text/html', 'text/markdown'] as const;
const HTML_ONLY_PRODUCES = ['text/html'] as const;
const LLMS_DESCRIBEDBY_LINK = '</llms.txt>; rel="describedby"';

function isMachineReadablePath(pathname: string): boolean {
  return (
    /^\/(api|trpc)(\/|$)/.test(pathname) ||
    pathname === '/llms.txt' ||
    pathname === '/llms-full.txt' ||
    pathname === '/robots.txt' ||
    pathname === '/sitemap.xml'
  );
}

function isRscRequest(request: NextRequest): boolean {
  return (
    request.headers.has('rsc') ||
    request.headers.has('next-router-state-tree') ||
    request.headers.has('next-router-prefetch') ||
    request.headers.has('next-router-segment-prefetch') ||
    request.nextUrl.searchParams.has('_rsc')
  );
}

function isDocumentRequest(request: NextRequest): boolean {
  const method = request.method.toUpperCase();
  return (method === 'GET' || method === 'HEAD') && !isRscRequest(request);
}

function markdownNotFoundResponse(request: NextRequest, pathname: string): Response {
  return new Response(buildAgentNotFoundMarkdown(pathname, request.nextUrl.origin), {
    status: 404,
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
      Vary: 'Accept',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      Link: LLMS_DESCRIBEDBY_LINK,
    },
  });
}

function notAcceptableResponse(acceptHeader: string): Response {
  return new Response(
    `Not Acceptable\n\nAvailable: text/html, text/markdown\nYou requested: ${acceptHeader}\n`,
    {
      status: 406,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        Vary: 'Accept',
        'Cache-Control': 'no-store',
      },
    },
  );
}

function rewriteToMarkdown(
  request: NextRequest,
  classification: Parameters<typeof markdownPathForClassification>[0],
): NextResponse {
  const url = request.nextUrl.clone();
  url.pathname = markdownPathForClassification(classification);
  url.search = '';

  const response = NextResponse.rewrite(url);
  appendVaryAccept(response.headers);
  return response;
}

function negotiateAgentMarkdown(request: NextRequest): Response | NextResponse | null {
  const pathname = request.nextUrl.pathname;
  const directMarkdownSource = markdownSourcePathname(pathname);

  if (directMarkdownSource !== null) {
    const classification = classifyPathname(directMarkdownSource);
    if (supportsMarkdownRepresentation(classification) && classification.type !== 'unknown') {
      return rewriteToMarkdown(request, classification);
    }
    return markdownNotFoundResponse(request, pathname);
  }

  if (!isDocumentRequest(request)) return null;

  const firstSegment = pathname.split('/').filter(Boolean)[0];
  const hasLocalePrefix = firstSegment
    ? (routing.locales as readonly string[]).includes(firstSegment)
    : true;
  if (!hasLocalePrefix && isUnprefixedKnownPath(pathname)) return null;

  const classification = classifyPathname(pathname);
  const canServeMarkdown = supportsMarkdownRepresentation(classification);
  const produces = canServeMarkdown ? MARKDOWN_PRODUCES : HTML_ONLY_PRODUCES;
  const acceptHeader = request.headers.get('accept');
  const chosen = preferredType(acceptHeader, produces);

  if (chosen === 'text/markdown' && canServeMarkdown) {
    if (classification.type === 'unknown') {
      return markdownNotFoundResponse(request, pathname);
    }
    return rewriteToMarkdown(request, classification);
  }

  if (chosen === null && acceptHeader) {
    return notAcceptableResponse(acceptHeader);
  }

  return null;
}

function addAgentDiscoveryHeaders(response: NextResponse): NextResponse {
  appendVaryAccept(response.headers);
  appendLinkHeader(response.headers, LLMS_DESCRIBEDBY_LINK);
  return response;
}

function routeRequest(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  if (isMachineReadablePath(pathname)) {
    return NextResponse.next();
  }

  const negotiated = negotiateAgentMarkdown(request);
  if (negotiated) return negotiated;

  const response = handleI18nRouting(request);
  return isDocumentRequest(request) ? addAgentDiscoveryHeaders(response) : response;
}

export const proxy = isValidClerkKey(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY)
  ? clerkMiddleware(async (auth, request) => {
      if (isProtectedRoute(request)) await auth.protect();
      return routeRequest(request);
    })
  : (request: NextRequest) => {
      if (isProtectedRoute(request)) return new NextResponse(null, { status: 404 });
      return routeRequest(request);
    };

export const config = {
  matcher: [
    // Match all paths except:
    // - Next.js internals and static assets
    // - SEO/crawl files: robots.txt, sitemap.xml, llms.txt, llms-full.txt
    // - Next.js metadata image routes
    '/((?!_next|robots\\.txt|sitemap\\.xml|llms\\.txt|llms-full\\.txt|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)|icon|apple-icon|twitter-image|opengraph-image).*)',
    '/(api|trpc)(.*)',
  ],
};
