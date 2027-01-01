/**
 * Deterministic simulated memory address generator for C LNode structs.
 * Generates 408-style hex addresses like 0x1040, 0x104A, 0x1058, etc.
 */
const DEFAULT_STRIDES = [0x0A, 0x0E, 0x14, 0x0C, 0x10, 0x12, 0x08, 0x16];

export class AddressAllocator {
  private current: number;
  private step = 0;

  constructor(baseAddress = 0x1040) {
    this.current = baseAddress;
  }

  next(): string {
    const addr = `0x${this.current.toString(16).toUpperCase().padStart(4, '0')}`;
    const stride = DEFAULT_STRIDES[this.step % DEFAULT_STRIDES.length];
    this.current += stride;
    this.step += 1;
    return addr;
  }

  reset(baseAddress = 0x1040): void {
    this.current = baseAddress;
    this.step = 0;
  }
}
