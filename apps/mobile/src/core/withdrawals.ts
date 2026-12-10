import type { Action, Role, Status } from "./api.ts";

/** What the server will accept from this role; it still checks every call. */
export function actionsFor(status: Status, role: Role): Action[] {
  if (status === "requested") return role === "parent" ? ["approve", "reject"] : ["cancel"];
  if (status === "approved") return role === "parent" ? ["settle", "cancel"] : ["cancel"];
  return [];
}
