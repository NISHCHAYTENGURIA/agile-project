import mongoose, { Schema, Document, Types } from 'mongoose';

export type TaskType = 'story' | 'bug' | 'task';
export type TaskStatus = 'backlog' | 'todo' | 'in-progress' | 'review' | 'done';
export type TaskPriority = 'low' | 'medium' | 'high' | 'critical';

export interface ITask extends Document {
  _id: Types.ObjectId;
  projectId: Types.ObjectId;
  sprintId: Types.ObjectId | null;
  issueKey: string;
  title: string;
  description: string;
  type: TaskType;
  status: TaskStatus;
  priority: TaskPriority;
  storyPoints: number;
  assigneeId: Types.ObjectId | null;
  reporterId: Types.ObjectId;
  dueDate: Date | null;
  orderIndex: number;
  completedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  __v: number;
}

const taskSchema = new Schema<ITask>(
  {
    projectId: {
      type: Schema.Types.ObjectId,
      ref: 'Project',
      required: [true, 'projectId is required'],
    },
    sprintId: {
      type: Schema.Types.ObjectId,
      ref: 'Sprint',
      default: null,
    },
    issueKey: {
      type: String,
      required: [true, 'issueKey is required'],
      unique: true,
      uppercase: true,
      trim: true,
    },
    title: {
      type: String,
      required: [true, 'Task title is required'],
      trim: true,
      minlength: [3, 'Title must be at least 3 characters'],
      maxlength: [200, 'Title cannot exceed 200 characters'],
    },
    description: {
      type: String,
      default: '',
      maxlength: [5000, 'Description cannot exceed 5000 characters'],
    },
    type: {
      type: String,
      enum: {
        values: ['story', 'bug', 'task'],
        message: '{VALUE} is not a valid issue type',
      },
      default: 'task',
      required: true,
    },
    status: {
      type: String,
      enum: {
        values: ['backlog', 'todo', 'in-progress', 'review', 'done'],
        message: '{VALUE} is not a valid task status',
      },
      default: 'backlog',
      required: true,
    },
    priority: {
      type: String,
      enum: {
        values: ['low', 'medium', 'high', 'critical'],
        message: '{VALUE} is not a valid priority level',
      },
      default: 'medium',
      required: true,
    },
    storyPoints: {
      type: Number,
      default: 0,
      min: [0, 'Story points cannot be negative'],
      max: [100, 'Story points cannot exceed 100'],
      validate: {
        validator: Number.isInteger,
        message: 'Story points must be a whole integer',
      },
    },
    assigneeId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    reporterId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'reporterId is required'],
    },
    dueDate: {
      type: Date,
      default: null,
    },
    orderIndex: {
      type: Number,
      required: true,
      default: 1024,
    },
    completedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    optimisticConcurrency: true,
  }
);

taskSchema.pre('save', function (next) {
  if (this.isModified('status')) {
    this.completedAt = this.status === 'done' ? new Date() : null;
  }
  next();
});

taskSchema.index({ projectId: 1, sprintId: 1, status: 1, orderIndex: 1 });
taskSchema.index({ assigneeId: 1, status: 1, dueDate: 1 });
taskSchema.index({ projectId: 1, sprintId: 1, completedAt: 1 });

export const Task = mongoose.model<ITask>('Task', taskSchema);
