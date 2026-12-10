/**
 * Environment variable validation
 * This module validates required environment variables on application startup
 */

type EnvVarConfig = {
  name: string;
  required: boolean | 'production';
  validate?: (value: string) => boolean;
  errorMessage?: string;
};

/**
 * Environment variable configuration with validation rules
 */
const ENV_VAR_CONFIG: EnvVarConfig[] = [
  // Database
  {
    name: 'MONGODB_URI',
    required: true,
    validate: (v) => v.startsWith('mongodb://') || v.startsWith('mongodb+srv://'),
    errorMessage: 'MONGODB_URI must be a valid MongoDB connection string (mongodb:// or mongodb+srv://)',
  },
  // Authentication
  {
    name: 'NEXTAUTH_URL',
    required: true,
    validate: (v) => v.startsWith('http://') || v.startsWith('https://'),
    errorMessage: 'NEXTAUTH_URL must be a valid URL',
  },
  {
    name: 'NEXTAUTH_SECRET',
    required: true,
    validate: (v) => v.length >= 32,
    errorMessage: 'NEXTAUTH_SECRET must be at least 32 characters long',
  },
  // Email (required unless RESEND_API_KEY is configured — checked below)
  {
    name: 'EMAIL_USER',
    required: false,
  },
  {
    name: 'EMAIL_PASSWORD',
    required: false,
  },
  {
    name: 'EMAIL_FROM',
    required: 'production',
  },
  {
    name: 'CRON_SECRET',
    required: 'production',
    validate: (v) => v.length >= 16,
    errorMessage: 'CRON_SECRET must be at least 16 characters in production',
  },
  // Stripe — TEST MODE ONLY (proof-of-concept card contributions + payouts).
  // All three are optional: the app runs fine without them and falls back to
  // the manual payment methods. If they ARE set, they MUST be test-mode keys —
  // we refuse to boot with a live key so no real money can ever move.
  {
    name: 'STRIPE_SECRET_KEY',
    required: false,
    validate: (v) => v.startsWith('sk_test_'),
    errorMessage:
      'STRIPE_SECRET_KEY must be a Stripe TEST-mode secret key (starts with "sk_test_"). This app supports Stripe test mode only — live keys are rejected.',
  },
  {
    name: 'NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY',
    required: false,
    validate: (v) => v.startsWith('pk_test_'),
    errorMessage:
      'NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY must be a Stripe TEST-mode publishable key (starts with "pk_test_").',
  },
  {
    name: 'STRIPE_WEBHOOK_SECRET',
    required: false,
    validate: (v) => v.startsWith('whsec_'),
    errorMessage:
      'STRIPE_WEBHOOK_SECRET must be a Stripe webhook signing secret (starts with "whsec_"). Get it from `stripe listen` or the Dashboard webhook endpoint.',
  },
  // App URL
  {
    name: 'NEXT_PUBLIC_APP_URL',
    required: 'production',
    validate: (v) => {
      // In production, require HTTPS. In development, allow HTTP for localhost
      if (process.env.NODE_ENV === 'production') {
        return v.startsWith('https://');
      }
      return v.startsWith('http://') || v.startsWith('https://');
    },
    errorMessage: 'NEXT_PUBLIC_APP_URL must use HTTPS in production',
  },
];

/**
 * Result of environment variable validation
 */
export type ValidationResult = {
  valid: boolean;
  errors: string[];
  warnings: string[];
};

/**
 * Validates that all required environment variables are set
 * Returns validation result with errors and warnings
 */
export function validateEnvVars(): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const isProduction = process.env.NODE_ENV === 'production';

  for (const config of ENV_VAR_CONFIG) {
    const value = process.env[config.name];
    const isRequired = config.required === true || (config.required === 'production' && isProduction);

    // Check if required variable is missing
    if (isRequired && !value) {
      errors.push(`Missing required environment variable: ${config.name}`);
      continue;
    }

    // Skip validation if value is not set (optional var)
    if (!value) {
      continue;
    }

    // Run custom validation if provided
    if (config.validate && !config.validate(value)) {
      errors.push(config.errorMessage || `Invalid value for ${config.name}`);
    }
  }

  // Require either RESEND_API_KEY or SMTP credentials (EMAIL_USER + EMAIL_PASSWORD)
  const hasResend = Boolean(process.env.RESEND_API_KEY);
  const hasSmtp = Boolean(process.env.EMAIL_USER && process.env.EMAIL_PASSWORD);
  if (!hasResend && !hasSmtp) {
    errors.push(
      'Email transport not configured: set RESEND_API_KEY (recommended) or EMAIL_USER and EMAIL_PASSWORD'
    );
  }

  // Production-specific validations
  if (isProduction) {
    if (
      process.env.DEMO_ACCOUNT_EMAIL &&
      process.env.ALLOW_DEMO_BYPASS_IN_PRODUCTION !== 'true'
    ) {
      errors.push(
        'DEMO_ACCOUNT_EMAIL must not be set in production (it bypasses MFA). Unset it, or explicitly set ALLOW_DEMO_BYPASS_IN_PRODUCTION=true for a public demo environment.'
      );
    }
    if (!process.env.UPSTASH_REDIS_REST_URL || !process.env.UPSTASH_REDIS_REST_TOKEN) {
      warnings.push(
        'UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN not set — API rate limiting will fall back to per-instance memory'
      );
    }
    if (!process.env.ADMIN_EMAILS) {
      warnings.push(
        'ADMIN_EMAILS not set — no system admin accounts are configured for /admin/support or /api/audit/log'
      );
    }
  }

  // Development-specific warnings
  if (!isProduction) {
    if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
      warnings.push('Google OAuth not configured (GOOGLE_CLIENT_ID/GOOGLE_CLIENT_SECRET missing)');
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

/**
 * Validates environment variables and throws if invalid
 * Call this on application startup to prevent running with missing vars
 */
export function validateEnvVarsOrThrow(): void {
  const result = validateEnvVars();

  // Log warnings
  if (result.warnings.length > 0) {
    console.warn('\n⚠️  Environment variable warnings:');
    result.warnings.forEach((warning) => console.warn(`   - ${warning}`));
    console.warn('');
  }

  // Throw on errors
  if (!result.valid) {
    console.error('\n❌ Environment variable validation failed:');
    result.errors.forEach((error) => console.error(`   - ${error}`));
    console.error('\nPlease check your .env file and ensure all required variables are set.');
    console.error('See .env.example for a template.\n');
    throw new Error(`Missing or invalid environment variables: ${result.errors.join('; ')}`);
  }

  console.log('✓ Environment variables validated successfully');
}

/**
 * Validates environment variables specific to a feature
 * @param feature The feature to validate environment variables for
 */
export function validateFeatureEnvVars(feature: 'email' | 'stripe') {
  switch (feature) {
    case 'email':
      if (!process.env.EMAIL_SERVER || !process.env.EMAIL_FROM) {
        throw new Error('Email feature requires EMAIL_SERVER and EMAIL_FROM environment variables');
      }
      break;
    case 'stripe':
      if (!process.env.STRIPE_SECRET_KEY || !process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY) {
        throw new Error('Stripe feature requires STRIPE_SECRET_KEY and NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY environment variables');
      }
      if (!process.env.STRIPE_SECRET_KEY.startsWith('sk_test_')) {
        throw new Error('Stripe feature requires a TEST-mode secret key (sk_test_…). This app supports Stripe test mode only.');
      }
      break;
    default:
      throw new Error(`Unknown feature: ${feature}`);
  }

  return true;
}