import { createServerClient } from '@supabase/ssr'
import { type NextRequest, NextResponse } from 'next/server'
import { isStaleAuthSessionError } from '@/lib/auth/session-errors'
import { requiresRegistrationSignIn } from '@/lib/registration/protected-path'
import type { Database } from '@/lib/supabase/types'

const clearStaleAuthCookies = (
  request: NextRequest,
  response: NextResponse,
) => {
  for (const cookie of request.cookies.getAll()) {
    if (!cookie.name.startsWith('sb-') || !cookie.name.includes('-auth-token'))
      continue
    request.cookies.delete(cookie.name)
    response.cookies.set(cookie.name, '', { maxAge: 0, path: '/' })
  }
}

export async function updateSession(request: NextRequest) {
  // Overwrite any caller-provided value; use this request, never a referrer.
  request.headers.set(
    'x-auth-return-to',
    `${request.nextUrl.pathname}${request.nextUrl.search}`,
  )
  let supabaseResponse = NextResponse.next({
    request,
  })

  // If the env vars are not set, skip proxy check. You can remove this
  // once you setup the project.
  // if (!hasEnvVars) {
  //   return supabaseResponse;
  // }

  // With Fluid compute, don't put this client in a global environment
  // variable. Always create a new one on each request.
  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          )
          supabaseResponse = NextResponse.next({
            request,
          })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options),
          )
        },
      },
    },
  )

  // Do not run code between createServerClient and
  // supabase.auth.getClaims(). A simple mistake could make it very hard to debug
  // issues with users being randomly logged out.

  // IMPORTANT: If you remove getClaims() and you use server-side rendering
  // with the Supabase client, your users may be randomly logged out.
  let signedIn = false
  try {
    const { data, error } = await supabase.auth.getClaims()
    if (error && isStaleAuthSessionError(error)) {
      clearStaleAuthCookies(request, supabaseResponse)
    }
    signedIn = !error && Boolean(data?.claims.sub)
  } catch (error: unknown) {
    if (!isStaleAuthSessionError(error)) throw error
    clearStaleAuthCookies(request, supabaseResponse)
  }

  // getClaims has already refreshed and verified the session token. This only
  // decides whether to send a signed-out visitor to sign in before streaming;
  // the page itself still verifies the user with Supabase Auth and the
  // database enforces access, so a second Auth round trip here is redundant.
  if (
    (request.method === 'GET' || request.method === 'HEAD') &&
    requiresRegistrationSignIn(request.nextUrl.pathname)
  ) {
    if (!signedIn) {
      const destination = request.nextUrl.clone()
      destination.pathname = '/auth/login'
      destination.search = ''
      destination.searchParams.set(
        'returnTo',
        `${request.nextUrl.pathname}${request.nextUrl.search}`,
      )
      const response = NextResponse.redirect(destination)
      response.headers.set('Cache-Control', 'private, no-store')
      for (const cookie of supabaseResponse.cookies.getAll())
        response.cookies.set(cookie)
      return response
    }
  }

  // if (!user && !request.nextUrl.pathname.startsWith('/auth')) {
  //   const url = request.nextUrl.clone()
  //   url.pathname = '/auth/login'
  //   return NextResponse.redirect(url)
  // }

  // IMPORTANT: You *must* return the supabaseResponse object as it is.
  // If you're creating a new response object with NextResponse.next() make sure to:
  // 1. Pass the request in it, like so:
  //    const myNewResponse = NextResponse.next({ request })
  // 2. Copy over the cookies, like so:
  //    myNewResponse.cookies.setAll(supabaseResponse.cookies.getAll())
  // 3. Change the myNewResponse object to fit your needs, but avoid changing
  //    the cookies!
  // 4. Finally:
  //    return myNewResponse
  // If this is not done, you may be causing the browser and server to go out
  // of sync and terminate the user's session prematurely!

  return supabaseResponse
}
