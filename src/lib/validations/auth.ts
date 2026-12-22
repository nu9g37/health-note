import { z } from "zod";

export const AUTH_VALIDATION_ERROR_KEYS = {
  invalidEmail: "invalidEmail",
  passwordRequired: "passwordRequired",
  passwordMinLength: "passwordMinLength",
  passwordsDoNotMatch: "passwordsDoNotMatch",
} as const;

export type AuthValidationErrorKey =
  (typeof AUTH_VALIDATION_ERROR_KEYS)[keyof typeof AUTH_VALIDATION_ERROR_KEYS];

const AUTH_VALIDATION_ERROR_KEY_SET = new Set<string>(
  Object.values(AUTH_VALIDATION_ERROR_KEYS),
);

export function isAuthValidationErrorKey(
  value: string,
): value is AuthValidationErrorKey {
  return AUTH_VALIDATION_ERROR_KEY_SET.has(value);
}

const passwordConfirmationFields = {
  password: z.string().min(8, AUTH_VALIDATION_ERROR_KEYS.passwordMinLength),
  confirmPassword: z.string(),
};

function passwordsMatch(d: { password: string; confirmPassword: string }) {
  return d.password === d.confirmPassword;
}

const passwordMismatchError = {
  message: AUTH_VALIDATION_ERROR_KEYS.passwordsDoNotMatch,
  path: ["confirmPassword"],
};

export const signInSchema = z.object({
  email: z.email(AUTH_VALIDATION_ERROR_KEYS.invalidEmail),
  password: z.string().min(1, AUTH_VALIDATION_ERROR_KEYS.passwordRequired),
});

export const signUpSchema = z
  .object({
    email: z.email(AUTH_VALIDATION_ERROR_KEYS.invalidEmail),
    ...passwordConfirmationFields,
  })
  .refine(passwordsMatch, passwordMismatchError);

export const forgotPasswordSchema = z.object({
  email: z.email(AUTH_VALIDATION_ERROR_KEYS.invalidEmail),
});

export const resetPasswordSchema = z
  .object(passwordConfirmationFields)
  .refine(passwordsMatch, passwordMismatchError);
