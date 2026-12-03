export type GlobalRole = 'ADMIN' | 'MEMBER';
export type ProjectRole = 'PRODUCT_OWNER' | 'SCRUM_MASTER' | 'DEVELOPER';
export type EffectiveRole = 'ADMIN' | ProjectRole;

export type TaskType = 'story' | 'bug' | 'task';
export type TaskStatus = 'backlog' | 'todo' | 'in-progress' | 'review' | 'done';
export type TaskPriority = 'low' | 'medium' | 'high' | 'critical';
export type SprintStatus = 'planned' | 'active' | 'completed';

export interface User {
  _id: string;
  name: string;
  email: string;
  role: GlobalRole;
  isActive?: boolean;
  avatar: string | null;
  assignedProjects: string[];
}

export interface ProjectSummary {
  _id: string;
  title: string;
  key: string;
  description: string;
  ownerId: string;
  memberCount: number;
  currentUserRole: EffectiveRole | null;
  activeSprint: {
    _id: string;
    name: string;
    startDate: string;
    endDate: string;
    status: SprintStatus;
    progressPercent: number;
  } | null;
  membersPreview: Array<{
    _id: string;
    name: string;
    avatar: string | null;
    role: ProjectRole;
  }>;
  createdAt: string;
}

export interface ProjectMember {
  userId: {
    _id: string;
    name: string;
    email: string;
    avatar: string | null;
    role?: GlobalRole;
    isActive?: boolean;
  };
  role: ProjectRole;
  joinedAt: string;
}

export interface ProjectDetail {
  _id: string;
  title: string;
  key: string;
  description: string;
  ownerId: string;
  members: ProjectMember[];
  issueCounter: number;
  currentUserRole: EffectiveRole | null;
  createdAt: string;
}

export interface Sprint {
  _id: string;
  projectId: string;
  name: string;
  goal: string;
  startDate: string;
  endDate: string;
  status: SprintStatus;
  createdAt: string;
  updatedAt: string;
}

export interface TaskAssignee {
  _id: string;
  name: string;
  avatar: string | null;
}

export interface TaskItem {
  _id: string;
  projectId: string;
  sprintId: string | null;
  issueKey: string;
  title: string;
  description: string;
  type: TaskType;
  status: TaskStatus;
  priority: TaskPriority;
  storyPoints: number;
  assigneeId: string | null;
  assignee: TaskAssignee | null;
  reporterId: string;
  reporter: TaskAssignee | null;
  dueDate: string | null;
  orderIndex: number;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
  __v: number;
}

export interface ActivityLogEntry {
  _id: string;
  projectId: string;
  taskId: string | null;
  userId: {
    _id: string;
    name: string;
    email: string;
    avatar: string | null;
  };
  action: string;
  metadata: Record<string, unknown>;
  timestamp: string;
}

export interface BurndownPoint {
  date: string;
  idealRemaining: number;
  actualRemaining: number | null;
}

export interface AnalyticsResponse {
  burndown: {
    sprintId: string | null;
    sprintName: string;
    totalPoints: number;
    series: BurndownPoint[];
  };
  velocity: {
    averageVelocity: number;
    sprints: Array<{
      sprintId: string;
      name: string;
      committedPoints: number;
      completedPoints: number;
    }>;
  };
  distribution: {
    byStatus: Array<{ status: string; taskCount: number; storyPoints: number }>;
    byPriority: Array<{ priority: string; taskCount: number; storyPoints: number }>;
    byAssignee: Array<{
      assigneeId: string | null;
      name: string;
      taskCount: number;
      storyPoints: number;
      completedPoints: number;
    }>;
  };
}
