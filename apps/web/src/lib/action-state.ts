export interface ActionState {
  /** Null before the form was sent. */
  readonly ok: boolean | null;
  readonly message: string;
}
