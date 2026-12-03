import mongoose, { Schema, Document, Types } from 'mongoose';

export type SprintStatus = 'planned' | 'active' | 'completed';

export interface ISprint extends Document {
  _id: Types.ObjectId;
  projectId: Types.ObjectId;
  name: string;
  goal: string;
  startDate: Date;
  endDate: Date;
  status: SprintStatus;
  createdAt: Date;
  updatedAt: Date;
}

const sprintSchema = new Schema<ISprint>(
  {
    projectId: {
      type: Schema.Types.ObjectId,
      ref: 'Project',
      required: [true, 'projectId is required'],
    },
    name: {
      type: String,
      required: [true, 'Sprint name is required'],
      trim: true,
      minlength: [2, 'Sprint name must be at least 2 characters'],
      maxlength: [80, 'Sprint name cannot exceed 80 characters'],
    },
    goal: {
      type: String,
      default: '',
      trim: true,
      maxlength: [500, 'Sprint goal cannot exceed 500 characters'],
    },
    startDate: {
      type: Date,
      required: [true, 'Sprint startDate is required'],
    },
    endDate: {
      type: Date,
      required: [true, 'Sprint endDate is required'],
      validate: {
        validator: function (this: ISprint, value: Date) {
          return !this.startDate || value > this.startDate;
        },
        message: 'endDate must be strictly later than startDate',
      },
    },
    status: {
      type: String,
      enum: {
        values: ['planned', 'active', 'completed'],
        message: '{VALUE} is not a valid sprint status',
      },
      default: 'planned',
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

sprintSchema.index({ projectId: 1, status: 1, startDate: -1 });
sprintSchema.index(
  { projectId: 1 },
  {
    unique: true,
    partialFilterExpression: { status: 'active' },
    name: 'unique_active_sprint_per_project',
  }
);

export const Sprint = mongoose.model<ISprint>('Sprint', sprintSchema);
