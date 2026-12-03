import { Request, Response, NextFunction } from 'express';
import { sendSuccess } from '../../utils/errors';
import { getParam } from '../../utils/params';
import * as projectService from './project.service';

export async function create(req: Request, res: Response, next: NextFunction) {
  try {
    const project = await projectService.createProject(req.authContext!.userId, req.body);
    return sendSuccess(res, project, 201);
  } catch (err) {
    next(err);
  }
}

export async function list(req: Request, res: Response, next: NextFunction) {
  try {
    const projects = await projectService.listProjectsForUser(
      req.authContext!.userId,
      req.authContext!.globalRole
    );
    return sendSuccess(res, projects);
  } catch (err) {
    next(err);
  }
}

export async function getById(req: Request, res: Response, next: NextFunction) {
  try {
    const project = await projectService.getProjectById(
      getParam(req, 'projectId'),
      req.authContext!.userId,
      req.authContext!.globalRole
    );
    return sendSuccess(res, project);
  } catch (err) {
    next(err);
  }
}

export async function addMember(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await projectService.addProjectMember(
      getParam(req, 'projectId'),
      req.authContext!.userId,
      req.body
    );
    return sendSuccess(res, result);
  } catch (err) {
    next(err);
  }
}

export async function updateMemberRole(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await projectService.updateMemberRole(
      getParam(req, 'projectId'),
      getParam(req, 'userId'),
      req.body.role
    );
    return sendSuccess(res, result);
  } catch (err) {
    next(err);
  }
}

export async function removeMember(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await projectService.removeProjectMember(
      getParam(req, 'projectId'),
      getParam(req, 'userId')
    );
    return sendSuccess(res, result);
  } catch (err) {
    next(err);
  }
}
