import { z } from 'zod';
import { randomUUID } from 'crypto';

const ErrorInputSchema = z.union([
  z.string(),
  z.instanceof(Error)
]);

const CodeSchema = z.string().min(1);

const EnvKeySchema = z.string().min(1);

const DateInputSchema = z.union([
  z.date(),
  z.string(),
  z.number()
]);

export interface StructuredError {
  error: string;
  code: string;
}

export function createErrorResponse(
  error: string | Error,
  code: string
): StructuredError {
  const validatedError = ErrorInputSchema.parse(error);
  const validatedCode = CodeSchema.parse(code);
  
  return {
    error: validatedError instanceof Error ? validatedError.message : validatedError,
    code: validatedCode
  };
}

export function validateEnv(key: string): string {
  const validatedKey = EnvKeySchema.parse(key);
  const value = process.env[validatedKey];
  
  if (typeof value !== 'string' || value.length === 0) {
    throw new Error(`Environment variable ${validatedKey} is required but not defined`);
  }
  
  return value;
}

export function formatDate(d: Date | string | number): string {
  const validatedInput = DateInputSchema.parse(d);
  const date = new Date(validatedInput);
  
  if (isNaN(date.getTime())) {
    throw new Error(`Invalid date value provided: ${validatedInput}`);
  }
  
  return date.toISOString();
}

export function generateId(): string {
  return randomUUID();
}