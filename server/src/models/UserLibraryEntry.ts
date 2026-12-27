import mongoose, { Document, Schema, Types } from 'mongoose';

export type ShelfType = 'currently_reading' | 'want_to_read' | 'favorites' | 'completed';

export interface IUserLibraryEntry extends Document {
  userId: Types.ObjectId;
  bookId: Types.ObjectId;
  shelf: ShelfType;
  isFavorite: boolean;
  progress: {
    percentage: number;
    pdfPage: number;
    epubCfi?: string;
    lastReadAt?: Date;
  };
  createdAt: Date;
  updatedAt: Date;
}

const userLibraryEntrySchema = new Schema<IUserLibraryEntry>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    bookId: {
      type: Schema.Types.ObjectId,
      ref: 'Book',
      required: true,
    },
    shelf: {
      type: String,
      enum: ['currently_reading', 'want_to_read', 'favorites', 'completed'],
      default: 'want_to_read',
    },
    isFavorite: {
      type: Boolean,
      default: false,
    },
    progress: {
      percentage: { type: Number, min: 0, max: 100, default: 0 },
      pdfPage: { type: Number, min: 1, default: 1 },
      epubCfi: { type: String },
      lastReadAt: { type: Date },
    },
  },
  {
    timestamps: true,
  },
);

userLibraryEntrySchema.index({ userId: 1, bookId: 1 }, { unique: true });

export const UserLibraryEntry = mongoose.model<IUserLibraryEntry>(
  'UserLibraryEntry',
  userLibraryEntrySchema,
);
