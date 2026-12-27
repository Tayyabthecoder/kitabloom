export const env = {
  get port(): number {
    return Number(process.env.PORT) || 5000;
  },
  get nodeEnv(): string {
    return process.env.NODE_ENV || 'development';
  },
  get isProduction(): boolean {
    return this.nodeEnv === 'production';
  },
  get mongodbUri(): string {
    const uri = process.env.MONGODB_URI;
    if (!uri) {
      throw new Error('MONGODB_URI environment variable is not configured');
    }
    return uri;
  },
  get jwtAccessSecret(): string {
    const secret = process.env.JWT_ACCESS_SECRET;
    if (secret) return secret;
    if (this.isProduction) {
      throw new Error('JWT_ACCESS_SECRET environment variable is required in production');
    }
    return 'kitabloom-dev-access-secret-change-in-production';
  },
  get jwtRefreshSecret(): string {
    const secret = process.env.JWT_REFRESH_SECRET;
    if (secret) return secret;
    if (this.isProduction) {
      throw new Error('JWT_REFRESH_SECRET environment variable is required in production');
    }
    return 'kitabloom-dev-refresh-secret-change-in-production';
  },
  get googleClientId(): string {
    return process.env.GOOGLE_CLIENT_ID || '';
  },
  get allowedOrigins(): string[] {
    return (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean);
  },
  get r2AccountId(): string {
    return process.env.R2_ACCOUNT_ID || '';
  },
  get r2AccessKeyId(): string {
    return process.env.R2_ACCESS_KEY_ID || '';
  },
  get r2SecretAccessKey(): string {
    return process.env.R2_SECRET_ACCESS_KEY || '';
  },
  get r2BucketName(): string {
    return process.env.R2_BUCKET_NAME || '';
  },
  get r2PublicCoverBaseUrl(): string {
    return process.env.R2_PUBLIC_COVER_BASE_URL || '';
  },
};
