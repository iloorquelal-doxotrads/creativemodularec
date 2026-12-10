/** Requisitos mínimos de contraseña (configurar lo mismo en Supabase → Authentication). */
export function passwordProblem(pw: string): string | null {
  if (pw.length < 10) return "La contraseña debe tener al menos 10 caracteres.";
  if (!/[a-z]/.test(pw) || !/[A-Z]/.test(pw) || !/\d/.test(pw)) return "Usa mayúsculas, minúsculas y números.";
  return null;
}
