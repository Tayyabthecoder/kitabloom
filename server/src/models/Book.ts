import mongoose, { Document, Schema, Types } from 'mongoose';

export type BookLanguage = 'en' | 'ur' | 'other';
export type TextDirection = 'ltr' | 'rtl';
export type BookFormat = 'pdf' | 'epub';
export type AgeGroup = 'all' | '3-5' | '6-8' | '9-12' | 'teen' | 'adult';
export type BookSourceType = 'r2_upload' | 'public_domain';
export type ExternalProvider = 'gutendex' | 'openlibrary' | null;
export type BookStatus = 'draft' | 'published' | 'archived';

export interface IBook extends Document {
  title: string;
  slug: string;
  author: string;
  description: string;
  language: BookLanguage;
  textDirection: TextDirection;
  format: BookFormat;
  categories: string[];
  tags: string[];
  isKidsSafe: boolean;
  ageGroup: AgeGroup;
  sourceType: BookSourceType;
  externalSource: {
    provider: ExternalProvider;
    externalId?: string;
    externalFileUrl?: string;
  };
  storage: {
    fileKey?: string;
    coverKey?: string;
    coverUrl?: string;
    fileSizeBytes?: number;
  };
  pageCount?: number;
  status: BookStatus;
  stats: {
    readsCount: number;
    averageRating: number;
    ratingsCount: number;
  };
  uploadedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const bookSchema = new Schema<IBook>(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 250,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    author: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },
    description: {
      type: String,
      default: '',
      maxlength: 5000,
    },
    language: {
      type: String,
      enum: ['en', 'ur', 'other'],
      required: true,
      index: true,
    },
    textDirection: {
      type: String,
      enum: ['ltr', 'rtl'],
      default: 'ltr',
    },
    format: {
      type: String,
      enum: ['pdf', 'epub'],
      required: true,
    },
    categories: {
      type: [String],
      default: [],
      index: true,
    },
    tags: {
      type: [String],
      default: [],
    },
    isKidsSafe: {
      type: Boolean,
      default: false,
      index: true,
    },
    ageGroup: {
      type: String,
      enum: ['all', '3-5', '6-8', '9-12', 'teen', 'adult'],
      default: 'all',
    },
    sourceType: {
      type: String,
      enum: ['r2_upload', 'public_domain'],
      required: true,
    },
    externalSource: {
      provider: {
        type: String,
        enum: ['gutendex', 'openlibrary', null],
        default: null,
      },
      externalId: { type: String },
      externalFileUrl: { type: String },
    },
    storage: {
      fileKey: { type: String },
      coverKey: { type: String },
      coverUrl: { type: String },
      fileSizeBytes: { type: Number },
    },
    pageCount: {
      type: Number,
      min: 1,
    },
    status: {
      type: String,
      enum: ['draft', 'published', 'archived'],
      default: 'published',
      index: true,
    },
    stats: {
      readsCount: { type: Number, default: 0 },
      averageRating: { type: Number, default: 0 },
      ratingsCount: { type: Number, default: 0 },
    },
    uploadedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  {
    timestamps: true,
  },
);

// Override language_override so documents with language: 'ur' never fail MongoDB text-index stemming
bookSchema.index(
  { title: 'text', author: 'text', tags: 'text' },
  { language_override: 'textSearchLanguage' },
);
bookSchema.index({ status: 1, language: 1, isKidsSafe: 1, createdAt: -1 });

export const Book = mongoose.model<IBook>('Book', bookSchema);
