import mongoose, { Document, Schema, Types } from 'mongoose';

export type ReportReason =
  | 'broken_file'
  | 'wrong_metadata'
  | 'copyright_issue'
  | 'inappropriate_content';

export type ReportStatus = 'open' | 'resolved' | 'dismissed';

export interface IBookReport extends Document {
  bookId: Types.ObjectId;
  reportedBy: Types.ObjectId;
  reason: ReportReason;
  details?: string;
  status: ReportStatus;
  resolvedBy?: Types.ObjectId;
  resolutionNote?: string;
  createdAt: Date;
  updatedAt: Date;
}

const bookReportSchema = new Schema<IBookReport>(
  {
    bookId: {
      type: Schema.Types.ObjectId,
      ref: 'Book',
      required: true,
    },
    reportedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    reason: {
      type: String,
      enum: ['broken_file', 'wrong_metadata', 'copyright_issue', 'inappropriate_content'],
      required: true,
    },
    details: {
      type: String,
      maxlength: 1000,
      trim: true,
    },
    status: {
      type: String,
      enum: ['open', 'resolved', 'dismissed'],
      default: 'open',
      index: true,
    },
    resolvedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
    resolutionNote: {
      type: String,
      maxlength: 1000,
      trim: true,
    },
  },
  {
    timestamps: true,
  },
);

export const BookReport = mongoose.model<IBookReport>('BookReport', bookReportSchema);
