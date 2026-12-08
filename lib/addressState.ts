/** Live feedback for the address box as someone types or pastes. */
export type AddressState = "empty" | "typing" | "valid" | "invalid";

/** How far along a typed address is: still being typed, complete, or impossible. */
export function addressState(value: string): AddressState {
  const v = value.trim();
  if (!v) return "empty";
  if (/^0x[0-9a-fA-F]{40}$/.test(v)) return "valid";
  if (/^(0|0x[0-9a-fA-F]{0,39})$/.test(v)) return "typing";
  return "invalid";
}
