import { NextRequest, NextResponse } from 'next/server';

export function middleware(request: NextRequest) {
  // Protect /admin routes with basic authentication only
  const isAdminRoute = request.nextUrl.pathname.startsWith('/admin');

  if (isAdminRoute) {
    const authHeader = request.headers.get('authorization');
    const adminPassword = process.env.ADMIN_PASSWORD;

    // If no auth header or password not set, return 401 with auth prompt
    if (!authHeader || !adminPassword) {
      return new NextResponse('Unauthorized', {
        status: 401,
        headers: {
          'WWW-Authenticate': `Basic realm="Admin Panel"`,
        },
      });
    }

    // Parse Basic Auth credentials
    if (!authHeader.startsWith('Basic ')) {
      return new NextResponse('Unauthorized', {
        status: 401,
        headers: {
          'WWW-Authenticate': `Basic realm="Admin Panel"`,
        },
      });
    }

    try {
      const base64Credentials = authHeader.slice(6);
      const credentials = Buffer.from(base64Credentials, 'base64').toString('utf-8');
      const [, password] = credentials.split(':');

      // Verify password
      if (password !== adminPassword) {
        return new NextResponse('Unauthorized', {
          status: 401,
          headers: {
            'WWW-Authenticate': `Basic realm="Admin Panel"`,
          },
        });
      }

      // Authentication successful, allow request to proceed
      return NextResponse.next();
    } catch (error) {
      console.error('Auth parse error:', error);
      return new NextResponse('Unauthorized', {
        status: 401,
        headers: {
          'WWW-Authenticate': `Basic realm="Admin Panel"`,
        },
      });
    }
  }

  // /b routes no longer protected by middleware - JWT validation happens in page component
  return NextResponse.next();
}

export const config = {
  matcher: ['/admin/:path*'],
};
