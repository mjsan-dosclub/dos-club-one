-- DC-372: Sign in with Apple (iPhone). Adds one value; no existing row changes.
ALTER TYPE "one"."IdentityProvider" ADD VALUE IF NOT EXISTS 'APPLE';
