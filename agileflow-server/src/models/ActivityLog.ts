import mongoose, { Schema, Document, Types } from 'mongoose';

export type ActivityAction =
  | 'TASK_CREATED'
  | 'TASK_UPDATED'
  | 'STATUS_CHANGED'
  | 'ASSIGNEE_CHANGED'
  | 'STORY_POINTS_CHANGED'
  | 'SPRINT_ASSIGNED'
  | 'SPRINT_STARTED'
  | 'SPRINT_COMPLETED'
  | 'MEMBER_ADDED';

export interface IActivityLog extends Document {
  _id: Types.ObjectId;
  projectId: Types.ObjectId;
  taskId: Types.ObjectId | null;
  userId: Types.ObjectId;
  action: ActivityAction;
  metadata: Record<string, unknown>;
  timestamp: Date;
}

const activityLogSchema = new Schema<IActivityLog>(
  {
    projectId: {
      type: Schema.Types.ObjectId,
      ref: 'Project',
      required: [true, 'projectId is required'],
      immutable: true,
    },
    taskId: {
      type: Schema.Types.ObjectId,
      ref: 'Task',
      default: null,
      immutable: true,
    },
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'userId is required'],
      immutable: true,
    },
    action: {
      type: String,
      required: [true, 'Action type is required'],
      enum: [
        'TASK_CREATED',
        'TASK_UPDATED',
        'STATUS_CHANGED',
        'ASSIGNEE_CHANGED',
        'STORY_POINTS_CHANGED',
        'SPRINT_ASSIGNED',
        'SPRINT_STARTED',
        'SPRINT_COMPLETED',
        'MEMBER_ADDED',
      ],
      immutable: true,
    },
    metadata: {
      type: Schema.Types.Mixed,
      default: {},
      immutable: true,
    },
    timestamp: {
      type: Date,
      default: Date.now,
      required: true,
      immutable: true,
    },
  },
  {
    versionKey: false,
  }
);

activityLogSchema.index({ projectId: 1, timestamp: -1 });
activityLogSchema.index({ taskId: 1, timestamp: -1 });
activityLogSchema.index({ timestamp: 1 }, { expireAfterSeconds: 15552000 });

export const ActivityLog = mongoose.model<IActivityLog>('ActivityLog', activityLogSchema);
