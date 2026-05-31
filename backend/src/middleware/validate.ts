import { NextFunction, Request, Response } from 'express';
import { AnyZodObject, ZodEffects, z } from 'zod';

type ZodSchema = AnyZodObject | ZodEffects<AnyZodObject>;

function runValidation(schema: ZodSchema, data: unknown) {
  return schema.parse(data);
}

export function validateBody(schema: ZodSchema) {
  return (req: Request, _res: Response, next: NextFunction) => {
    req.body = runValidation(schema, req.body);
    next();
  };
}

export function validateQuery<T extends z.ZodRawShape>(schema: z.ZodObject<T>) {
  return (req: Request, _res: Response, next: NextFunction) => {
    req.query = schema.parse(req.query) as Request['query'];
    next();
  };
}

export function validateParams<T extends z.ZodRawShape>(schema: z.ZodObject<T>) {
  return (req: Request, _res: Response, next: NextFunction) => {
    req.params = schema.parse(req.params) as Request['params'];
    next();
  };
}

