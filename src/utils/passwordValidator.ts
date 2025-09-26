/**
 * Password validation utilities with security best practices
 */

export interface PasswordValidationResult {
  isValid: boolean;
  errors: string[];
  strength: 'weak' | 'fair' | 'good' | 'strong';
  score: number; // 0-100
}

export interface PasswordRequirements {
  minLength?: number;
  maxLength?: number;
  requireUppercase?: boolean;
  requireLowercase?: boolean;
  requireNumbers?: boolean;
  requireSpecialChars?: boolean;
  preventCommonPasswords?: boolean;
  preventUserInfo?: boolean;
}

// Common weak passwords to block
const COMMON_PASSWORDS = [
  'password', 'password123', '123456', '12345678', 'qwerty', 'abc123',
  'monkey', '1234567', 'letmein', 'trustno1', 'dragon', 'baseball',
  'iloveyou', 'master', 'sunshine', 'ashley', 'bailey', 'passw0rd',
  'shadow', '123123', '654321', 'superman', 'qazwsx', 'michael'
];

// Default password requirements
export const DEFAULT_REQUIREMENTS: PasswordRequirements = {
  minLength: 8,
  maxLength: 128,
  requireUppercase: true,
  requireLowercase: true,
  requireNumbers: true,
  requireSpecialChars: true,
  preventCommonPasswords: true,
  preventUserInfo: true
};

/**
 * Validate password against requirements
 */
export function validatePassword(
  password: string,
  requirements: PasswordRequirements = DEFAULT_REQUIREMENTS,
  userInfo?: { email?: string; name?: string }
): PasswordValidationResult {
  const errors: string[] = [];
  let score = 100;

  // Check if password exists
  if (!password) {
    return {
      isValid: false,
      errors: ['Password is required'],
      strength: 'weak',
      score: 0
    };
  }

  // Length validation
  const minLength = requirements.minLength ?? 8;
  const maxLength = requirements.maxLength ?? 128;

  if (password.length < minLength) {
    errors.push(`Password must be at least ${minLength} characters long`);
    score -= 25;
  }

  if (password.length > maxLength) {
    errors.push(`Password must not exceed ${maxLength} characters`);
    score -= 10;
  }

  // Character type requirements
  if (requirements.requireUppercase && !/[A-Z]/.test(password)) {
    errors.push('Password must contain at least one uppercase letter');
    score -= 15;
  }

  if (requirements.requireLowercase && !/[a-z]/.test(password)) {
    errors.push('Password must contain at least one lowercase letter');
    score -= 15;
  }

  if (requirements.requireNumbers && !/\d/.test(password)) {
    errors.push('Password must contain at least one number');
    score -= 15;
  }

  if (requirements.requireSpecialChars && !/[!@#$%^&*(),.?":{}|<>_\-+=\[\]\\/'`~;]/.test(password)) {
    errors.push('Password must contain at least one special character');
    score -= 15;
  }

  // Check for common passwords
  if (requirements.preventCommonPasswords) {
    const lowerPassword = password.toLowerCase();
    if (COMMON_PASSWORDS.some(common => lowerPassword.includes(common))) {
      errors.push('Password is too common or easily guessable');
      score -= 30;
    }
  }

  // Check for user info in password
  if (requirements.preventUserInfo && userInfo) {
    const lowerPassword = password.toLowerCase();

    if (userInfo.email) {
      const emailParts = userInfo.email.toLowerCase().split('@')[0].split(/[._-]/);
      for (const part of emailParts) {
        if (part.length > 3 && lowerPassword.includes(part)) {
          errors.push('Password should not contain parts of your email');
          score -= 20;
          break;
        }
      }
    }

    if (userInfo.name) {
      const nameParts = userInfo.name.toLowerCase().split(/\s+/);
      for (const part of nameParts) {
        if (part.length > 3 && lowerPassword.includes(part)) {
          errors.push('Password should not contain your name');
          score -= 20;
          break;
        }
      }
    }
  }

  // Check for sequential or repeated characters
  if (/(.)\1{2,}/.test(password)) {
    errors.push('Password should not contain repeated characters');
    score -= 10;
  }

  if (/(?:abc|bcd|cde|def|efg|fgh|ghi|hij|ijk|jkl|klm|lmn|mno|nop|opq|pqr|qrs|rst|stu|tuv|uvw|vwx|wxy|xyz|012|123|234|345|456|567|678|789)/i.test(password)) {
    errors.push('Password should not contain sequential characters');
    score -= 10;
  }

  // Calculate strength based on score
  score = Math.max(0, score);
  let strength: 'weak' | 'fair' | 'good' | 'strong';

  if (score >= 80) {
    strength = 'strong';
  } else if (score >= 60) {
    strength = 'good';
  } else if (score >= 40) {
    strength = 'fair';
  } else {
    strength = 'weak';
  }

  // Bonus points for length and complexity
  if (password.length >= 12) score = Math.min(100, score + 5);
  if (password.length >= 16) score = Math.min(100, score + 5);

  // Check for mix of character types beyond requirements
  const hasUpper = /[A-Z]/.test(password);
  const hasLower = /[a-z]/.test(password);
  const hasNumber = /\d/.test(password);
  const hasSpecial = /[!@#$%^&*(),.?":{}|<>_\-+=\[\]\\/'`~;]/.test(password);
  const typeCount = [hasUpper, hasLower, hasNumber, hasSpecial].filter(Boolean).length;

  if (typeCount === 4) score = Math.min(100, score + 10);

  return {
    isValid: errors.length === 0,
    errors,
    strength,
    score: Math.max(0, Math.min(100, score))
  };
}

/**
 * Generate password strength suggestions
 */
export function getPasswordSuggestions(result: PasswordValidationResult): string[] {
  const suggestions: string[] = [];

  if (result.score < 40) {
    suggestions.push('Consider using a passphrase with multiple words');
    suggestions.push('Add a mix of uppercase, lowercase, numbers, and symbols');
  }

  if (result.score < 60) {
    suggestions.push('Make your password longer (12+ characters recommended)');
    suggestions.push('Avoid common words and patterns');
  }

  if (result.score < 80) {
    suggestions.push('Add more unique characters for better security');
  }

  return suggestions;
}

/**
 * Check if password has been breached (requires external API integration)
 * This is a placeholder for future implementation with Have I Been Pwned API
 */
export async function checkPasswordBreach(password: string): Promise<boolean> {
  // TODO: Implement with HIBP API
  // For now, return false (not breached)
  return false;
}