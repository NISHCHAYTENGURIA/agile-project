import mongoose, { Schema, Document, Types } from 'mongoose';
import { GlobalRole } from '../config/permissions';

export interface IUser extends Document {
  _id: Types.ObjectId;
  name: string;
  email: string;
  passwordHash: string;
  role: GlobalRole;
  isActive: boolean;
  avatar: string | null;
  assignedProjects: Types.ObjectId[];
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    name: {
      type: String,
      required: [true, 'User name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [80, 'Name cannot exceed 80 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Invalid email address format'],
    },
    passwordHash: {
      type: String,
      required: [true, 'Password hash is required'],
      select: false,
    },
    role: {
      type: String,
      enum: {
        values: ['ADMIN', 'MEMBER'],
        message: '{VALUE} is not a valid global role',
      },
      default: 'MEMBER',
      required: true,
    },
    isActive: {
      type: Boolean,
      default: true,
      required: true,
    },
    avatar: {
      type: String,
      default: null,
      trim: true,
      validate: {
        validator: (val: string | null) => val === null || val === '' || /^https?:\/\/.+/.test(val),
        message: 'Avatar must be a valid HTTP/HTTPS URL',
      },
    },
    assignedProjects: [
      {
        type: Schema.Types.ObjectId,
        ref: 'Project',
      },
    ],
  },
  {
    timestamps: true,
  }
);

userSchema.index({ assignedProjects: 1 });

export const User = mongoose.model<IUser>('User', userSchema);
