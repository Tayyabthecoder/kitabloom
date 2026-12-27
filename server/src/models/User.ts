import mongoose, { Document, Schema } from 'mongoose';

export type ReaderTheme = 'light' | 'sepia' | 'dark';
export type ReaderFontFamily = 'serif' | 'sans' | 'nastaliq';
export type UserRole = 'user' | 'admin';
export type AuthProvider = 'local' | 'google';

export interface IUserPreferences {
  readerTheme: ReaderTheme;
  fontSize: number;
  fontFamily: ReaderFontFamily;
  lineHeight: number;
}

export interface IUser extends Document {
  name: string;
  email: string;
  passwordHash?: string;
  authProvider: AuthProvider;
  googleId?: string;
  role: UserRole;
  preferences: IUserPreferences;
  refreshTokenHash?: string;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    passwordHash: {
      type: String,
      select: false,
    },
    authProvider: {
      type: String,
      enum: ['local', 'google'],
      default: 'local',
    },
    googleId: {
      type: String,
      sparse: true,
      index: true,
    },
    role: {
      type: String,
      enum: ['user', 'admin'],
      default: 'user',
    },
    preferences: {
      readerTheme: {
        type: String,
        enum: ['light', 'sepia', 'dark'],
        default: 'light',
      },
      fontSize: {
        type: Number,
        min: 14,
        max: 28,
        default: 18,
      },
      fontFamily: {
        type: String,
        enum: ['serif', 'sans', 'nastaliq'],
        default: 'serif',
      },
      lineHeight: {
        type: Number,
        min: 1.4,
        max: 2.4,
        default: 1.7,
      },
    },
    refreshTokenHash: {
      type: String,
      select: false,
    },
  },
  {
    timestamps: true,
  },
);

export const User = mongoose.model<IUser>('User', userSchema);
