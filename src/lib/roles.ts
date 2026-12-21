export const ROLES = ['CUSTOMER', 'OPERATOR', 'ADMIN'] as const;
export type Role = (typeof ROLES)[number];

export const USER_STATUS = ['ACTIVE', 'INACTIVE'] as const;
export type UserStatus = (typeof USER_STATUS)[number];

export const isRole = (value: unknown): value is Role =>
  typeof value === 'string' && (ROLES as readonly string[]).includes(value);
