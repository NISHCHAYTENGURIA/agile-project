import { Request, Response, NextFunction } from 'express';
import { sendSuccess } from '../../utils/errors';
import { getParam } from '../../utils/params';
import * as taskService from './task.service';

export async function create(req: Request, res: Response, next: NextFunction) {
  try {
    const task = await taskService.createTask(
      getParam(req, 'projectId'),
      req.authContext!.userId,
      req.body
    );
    return sendSuccess(res, task, 201);
  } catch (err) {
    next(err);
  }
}

export async function list(req: Request, res: Response, next: NextFunction) {
  try {
    const tasks = await taskService.listTasks(getParam(req, 'projectId'), {
      sprintId: typeof req.query.sprintId === 'string' ? req.query.sprintId : undefined,
      assigneeId: typeof req.query.assigneeId === 'string' ? req.query.assigneeId : undefined,
      status: typeof req.query.status === 'string' ? req.query.status : undefined,
      priority: typeof req.query.priority === 'string' ? req.query.priority : undefined,
      search: typeof req.query.search === 'string' ? req.query.search : undefined,
    });
    return sendSuccess(res, tasks);
  } catch (err) {
    next(err);
  }
}

export async function getById(req: Request, res: Response, next: NextFunction) {
  try {
    const task = await taskService.getTaskById(getParam(req, 'projectId'), getParam(req, 'taskId'));
    return sendSuccess(res, task);
  } catch (err) {
    next(err);
  }
}

export async function move(req: Request, res: Response, next: NextFunction) {
  try {
    const task = await taskService.moveTask(
      getParam(req, 'projectId'),
      getParam(req, 'taskId'),
      req.authContext!,
      req.body
    );
    return sendSuccess(res, task);
  } catch (err) {
    next(err);
  }
}

export async function update(req: Request, res: Response, next: NextFunction) {
  try {
    const task = await taskService.updateTask(
      getParam(req, 'projectId'),
      getParam(req, 'taskId'),
      req.authContext!,
      req.body
    );
    return sendSuccess(res, task);
  } catch (err) {
    next(err);
  }
}

export async function remove(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await taskService.deleteTask(getParam(req, 'projectId'), getParam(req, 'taskId'));
    return sendSuccess(res, result);
  } catch (err) {
    next(err);
  }
}
