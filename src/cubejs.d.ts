declare module 'cubejs' {
  class Cube {
    constructor(other?: Cube);
    static initSolver(): void;
    static fromString(str: string): Cube;
    static random(): Cube;
    asString(): string;
    move(alg: string): Cube;
    solve(): string;
    isSolved(): boolean;
  }
  export default Cube;
}
