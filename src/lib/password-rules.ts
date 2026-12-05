/** Password rules shared by sign-up, password reset and the settings page. */
export function validateNewPassword(password: string, confirm: string): { password?: string; confirm?: string } {
  const out: { password?: string; confirm?: string } = {};
  if (password.length < 10) out.password = "Use at least 10 characters.";
  else if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) out.password = "Include at least one letter and one number.";
  if (confirm !== password) out.confirm = "The two passwords do not match.";
  return out;
}
