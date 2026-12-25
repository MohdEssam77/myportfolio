// Resolves once it is known whether there is a stadium to look at, so the
// kick-off can wait for the crowd (but never for long).
let settle: (running: boolean) => void;

export const stadiumReady = new Promise<boolean>(
  (resolve) => (settle = resolve),
);
export const settleStadium = (running: boolean) => settle(running);
