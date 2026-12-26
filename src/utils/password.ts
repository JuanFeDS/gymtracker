const MIN_PASSWORD_LENGTH = 8;

export const isStrongPassword = (password: string) =>
    password.length >= MIN_PASSWORD_LENGTH && /[A-Za-z]/.test(password) && /\d/.test(password);
