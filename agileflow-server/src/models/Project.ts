import mongoose, { Schema, Document, Types } from 'mongoose';
import { ProjectRole } from '../config/permissions';

export interface IProjectMember {
  userId: Types.ObjectId;
  role: ProjectRole;
  joinedAt: Date;
}

export interface IProject extends Document {
  _id: Types.ObjectId;
  title: string;
  key: string;
  description: string;
  ownerId: Types.ObjectId;
  members: IProjectMember[];
  issueCounter: number;
  createdAt: Date;
  updatedAt: Date;
}

const projectMemberSchema = new Schema<IProjectMember>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Member userId is required'],
    },
    role: {
      type: String,
      enum: {
        values: ['PRODUCT_OWNER', 'SCRUM_MASTER', 'DEVELOPER'],
        message: '{VALUE} is not a valid project role',
      },
      default: 'DEVELOPER',
      required: true,
    },
    joinedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const projectSchema = new Schema<IProject>(
  {
    title: {
      type: String,
      required: [true, 'Project title is required'],
      trim: true,
      minlength: [3, 'Project title must be at least 3 characters'],
      maxlength: [100, 'Project title cannot exceed 100 characters'],
    },
    key: {
      type: String,
      required: [true, 'Project key is required'],
      unique: true,
      uppercase: true,
      trim: true,
      match: [/^[A-Z]{2,10}$/, 'Project key must be 2-10 uppercase letters (e.g., AGF)'],
    },
    description: {
      type: String,
      default: '',
      trim: true,
      maxlength: [1000, 'Description cannot exceed 1000 characters'],
    },
    ownerId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Project ownerId is required'],
    },
    members: {
      type: [projectMemberSchema],
      default: [],
      validate: {
        validator: function (members: IProjectMember[]) {
          const ids = members.map((m) => m.userId.toString());
          return ids.length === new Set(ids).size;
        },
        message: 'Duplicate userId entries are not allowed in project members',
      },
    },
    issueCounter: {
      type: Number,
      default: 0,
      min: 0,
    },
    createdAt: {
      type: Date,
      default: Date.now,
      immutable: true,
    },
  },
  {
    timestamps: { createdAt: false, updatedAt: true },
  }
);

projectSchema.index({ 'members.userId': 1 });
projectSchema.index({ ownerId: 1 });

export const Project = mongoose.model<IProject>('Project', projectSchema);
