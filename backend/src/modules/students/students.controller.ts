import type { Request, Response } from "express";
import { studentsService } from "./students.service";

export const studentsController = {
  async listStudents(req: Request, res: Response): Promise<void> {
    const result = await studentsService.listStudents(req.query as never);
    res.json(result);
  },

  async getStudent(req: Request, res: Response): Promise<void> {
    const student = await studentsService.getStudent(req.params.id);
    res.json({ student });
  },

  async createStudent(req: Request, res: Response): Promise<void> {
    const student = await studentsService.createStudent(req.body);
    res.status(201).json({ student });
  },

  async updateStudent(req: Request, res: Response): Promise<void> {
    const student = await studentsService.updateStudent(req.params.id, req.body);
    res.json({ student });
  },

  async assignStudent(req: Request, res: Response): Promise<void> {
    const assignment = await studentsService.assignStudent(req.params.id, req.body);
    res.json({ assignment });
  },

  async deleteStudent(req: Request, res: Response): Promise<void> {
    await studentsService.deleteStudent(req.params.id);
    res.json({ deleted: true });
  },
};
