import type { Action, Role, Status } from "./api.ts";

export const STATUS_LABEL: Record<Status, string> = {
  requested: "En attente",
  approved: "Acceptée, à régler",
  settled: "Réglée",
  rejected: "Refusée",
  cancelled: "Annulée",
};

export const ACTION_LABEL: Record<Action, string> = {
  approve: "Accepter",
  reject: "Refuser",
  settle: "Payé",
  cancel: "Annuler",
};

/** What the server will accept from this role; it still checks every call. */
export function actionsFor(status: Status, role: Role): Action[] {
  if (status === "requested") return role === "parent" ? ["approve", "reject"] : ["cancel"];
  if (status === "approved") return role === "parent" ? ["settle", "cancel"] : ["cancel"];
  return [];
}
