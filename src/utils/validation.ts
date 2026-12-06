const TYPO_DOMAIN_SUGGESTIONS: Record<string, string> = {
  'gmial.com': 'gmail.com',
  'gmai.com': 'gmail.com',
  'gamil.com': 'gmail.com',
  'gnail.com': 'gmail.com',
  'gmail.co': 'gmail.com',
  'gmail.cm': 'gmail.com',
  'yaho.com': 'yahoo.com',
  'yahooo.com': 'yahoo.com',
  'yhaoo.com': 'yahoo.com',
  'hotmal.com': 'hotmail.com',
  'hotmai.com': 'hotmail.com',
  'outlok.com': 'outlook.com',
  'outloo.com': 'outlook.com',
  'iclod.com': 'icloud.com',
  'icoud.com': 'icloud.com',
};

export function validateEmail(raw: string): { valid: boolean; error?: string } {
  const email = (raw || '').trim().toLowerCase();
  if (!email) {
    return { valid: false, error: 'Email address is required.' };
  }
  if (!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(email)) {
    return { valid: false, error: 'Please enter a valid email address (for example, name@example.com).' };
  }
  const domain = email.split('@')[1];
  if (domain && TYPO_DOMAIN_SUGGESTIONS[domain]) {
    const localPart = email.split('@')[0];
    return {
      valid: false,
      error: `Did you mean ${localPart}@${TYPO_DOMAIN_SUGGESTIONS[domain]}? Please double-check your email.`,
    };
  }
  return { valid: true };
}

export function validatePhone(raw: string): { valid: boolean; error?: string } {
  const digits = (raw || '').replace(/[^\d+]/g, '');
  if (!digits) {
    return { valid: false, error: 'Phone number is required.' };
  }
  if (digits.length < 7 || digits.length > 16) {
    return { valid: false, error: 'Please enter a valid contact phone number (7-15 digits).' };
  }
  return { valid: true };
}

export function validatePassword(raw: string): { valid: boolean; error?: string } {
  if (!raw || raw.length < 8) {
    return { valid: false, error: 'Password must be at least 8 characters long.' };
  }
  return { valid: true };
}
