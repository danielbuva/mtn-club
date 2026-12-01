// Next also loads .env.local. Explicit empty values keep external providers
// disabled in browser fixtures even when the launching shell has credentials.
export const disabledExternalProviders = {
  MEMBERSHIP_CHECKOUT_ENABLED: 'false',
  STRIPE_LIVE_MODE: 'false',
  STRIPE_SECRET_KEY: '',
  STRIPE_WEBHOOK_SECRET: '',
  REGISTRATION_EMAIL_ENABLED: 'false',
  REGISTRATION_EMAIL_FROM: '',
  REGISTRATION_RESEND_API_KEY: '',
  REGISTRATION_RESEND_WEBHOOK_SECRET: '',
  REGISTRATION_WORKER_SECRET: '',
}
