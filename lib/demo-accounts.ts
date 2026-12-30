// Fixed synthetic identities shared by the picker and the pilot readiness check.
export const demoRoles = [
  "SECRETARY",
  "PIC",
  "MANAGER",
  "DIRECTOR",
  "RECORDER",
  "CONTROL",
  "LEAD",
  "AUDITOR",
  "PIC2",
] as const;
export const demoAccounts = (["A", "B"] as const).flatMap((dept) =>
  demoRoles.map((name) => ({
    id: name + "-" + dept,
    dept,
    role: name === "PIC2" ? "PIC" : name,
  })),
);
export function matchesDemoAccount(user: {
  id: string;
  dept: string;
  role: string;
}) {
  return demoAccounts.some(
    (a) => a.id === user.id && a.dept === user.dept && a.role === user.role,
  );
}
