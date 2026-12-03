import { GlobalRole, ProjectRole } from '../config/permissions';

export interface AuthUser {
  id: string;
  email: string;
  role: GlobalRole;
}

export interface AuthContext {
  userId: string;
  email: string;
  globalRole: GlobalRole;
  projectRole: ProjectRole | null;
  projectId?: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
      authContext?: AuthContext;
    }
  }
}

export {};
