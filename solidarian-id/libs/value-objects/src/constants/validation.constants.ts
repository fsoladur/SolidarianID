/**
 * Validation constants for Value Objects
 * Centralizes all validation rules, regex patterns, and constraints
 */

// ==================== USERNAME VALIDATION ====================
export const USERNAME_MIN_LENGTH = 2;
export const USERNAME_MAX_LENGTH = 16;
export const USERNAME_REGEX = /^[a-zA-ZáéíóúüñÁÉÍÓÚÜÑàèìòùÀÈÌÒÙçÇ\s]+$/;

// ==================== MOBILE PHONE VALIDATION ====================
export const MOBILE_PHONE_REGEX = /^\+\d{1,3}\d{9}$/;

// ==================== USER LOCATION VALIDATION ====================
export const CITY_MIN_LENGTH = 1;
export const CITY_MAX_LENGTH = 25;
export const COUNTRY_CODE_REGEX = /^[A-Z]{2}$/; // ISO 3166-1 alpha-2
export const COUNTRY_CODE_LENGTH = 2;

// ==================== PASSWORD VALIDATION ====================
export const PASSWORD_MIN_LENGTH = 12;
export const PASSWORD_COMPLEXITY_REGEX = /^(?=.*[A-Z])(?=.*\d)(?=.*[\W_]).+$/;

// ==================== EMAIL VALIDATION ====================
export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
