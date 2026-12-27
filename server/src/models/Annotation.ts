import mongoose, { Document, Schema, Types } from 'mongoose';

export type AnnotationType = 'bookmark' | 'highlight' | 'note';
export type HighlightColor = 'yellow' | 'green' | 'blue' | 'pink';

export interface IAnnotation extends Document {
  userId: Types.ObjectId;
  bookId: Types.ObjectId;
  type: AnnotationType;
  location: {
    pdfPage?: number;
    epubCfiRange?: string;
  };
  selectedText?: string;
  noteText?: string;
  color: HighlightColor;
  createdAt: Date;
}

const annotationSchema = new Schema<IAnnotation>(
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
    type: {
      type: String,
      enum: ['bookmark', 'highlight', 'note'],
      required: true,
    },
    location: {
      pdfPage: { type: Number, min: 1 },
      epubCfiRange: { type: String },
    },
    selectedText: {
      type: String,
      maxlength: 3000,
    },
    noteText: {
      type: String,
      maxlength: 2000,
    },
    color: {
      type: String,
      enum: ['yellow', 'green', 'blue', 'pink'],
      default: 'yellow',
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  },
);

annotationSchema.index({ userId: 1, bookId: 1, createdAt: -1 });

export const Annotation = mongoose.model<IAnnotation>('Annotation', annotationSchema);
