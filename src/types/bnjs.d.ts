declare module "bn.js" {
  export default class BN {
    constructor(value?: string | number | bigint | BN, base?: number | "hex", endian?: "le" | "be");
    constructor(value: Uint8Array | ArrayLike<number>, endian?: "le" | "be");
    add(value: BN): BN;
    sub(value: BN): BN;
    mul(value: BN): BN;
    div(value: BN): BN;
    toNumber(): number;
    toString(base?: number | "hex"): string;
  }
}
