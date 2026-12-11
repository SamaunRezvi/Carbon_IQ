export type DomainErrorCode =
  | "INVALID_INPUT"
  | "DUPLICATE_UNIT"
  | "PLOT_ALREADY_CREDITED"
  | "UNKNOWN_UNIT"
  | "INVALID_TRANSITION"
  | "MISSING_CONSENT"
  | "NOT_CARBON_UNIT"
  | "LEVEL_TOO_LOW"
  | "SAME_PERSON"
  | "FORBIDDEN";

/** A rule of the domain was broken. Callers branch on `code`, never on the message. */
export class DomainError extends Error {
  readonly code: DomainErrorCode;

  constructor(code: DomainErrorCode, message: string) {
    super(message);
    this.name = "DomainError";
    this.code = code;
  }
}
