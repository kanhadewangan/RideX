// Pure, dependency-free: shared by API routes, client pages and the node self-check.
export type Status = "REQUESTED" | "ACCEPTED" | "ARRIVING" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED"

export const TRANSITIONS: Record<Status, Status[]> = {
  REQUESTED: ["ACCEPTED", "CANCELLED"],
  ACCEPTED: ["ARRIVING", "CANCELLED"],
  ARRIVING: ["IN_PROGRESS", "CANCELLED"],
  IN_PROGRESS: ["COMPLETED"],
  COMPLETED: [],
  CANCELLED: [],
}

export const ACTIVE_STATUSES: Status[] = ["ACCEPTED", "ARRIVING", "IN_PROGRESS"]

// The driver's forward step from `s` (never CANCELLED), or null when the ride is over.
export const nextDriverStatus = (s: Status) => TRANSITIONS[s].find((n) => n !== "CANCELLED" && n !== "ACCEPTED") ?? null

// Driver availability after a transition: busy once accepted, free again when the ride ends, else unchanged.
export const driverAvailableAfter = (next: Status): boolean | undefined =>
  next === "ACCEPTED" ? false : next === "COMPLETED" || next === "CANCELLED" ? true : undefined
