import { ERRORS, type ErrorCode } from '../shared/contracts.js';
export class ServiceError extends Error {
  constructor(readonly code: ErrorCode) {
    super(ERRORS[code].message);
    this.name = 'ServiceError';
  }
}
