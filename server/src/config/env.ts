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
  get b2KeyId(): string {
    return (process.env.B2_KEY_ID || '').trim();
  },
  get b2ApplicationKey(): string {
    return (process.env.B2_APPLICATION_KEY || '').trim();
  },
  get b2BucketName(): string {
    return (process.env.B2_BUCKET_NAME || '').trim();
  },
  get b2Endpoint(): string {
    const raw = (process.env.B2_ENDPOINT || '').trim().replace(/\/+$/, '');
    if (!raw) return '';
    return /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  },
  get b2Region(): string {
    const explicit = (process.env.B2_REGION || '').trim();
    if (explicit) return explicit;
    const match = this.b2Endpoint.match(/^https?:\/\/s3\.([^.]+)\.backblazeb2\.com/i);
    return match ? match[1] : 'us-west-004';
  },
  get b2PublicBaseUrl(): string {
    return (process.env.B2_PUBLIC_BASE_URL || '').trim().replace(/\/+$/, '');
  },
};
