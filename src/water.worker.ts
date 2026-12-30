import { createTank, type Order } from './tank';

let tank: ReturnType<typeof createTank>;

onmessage = ({ data }: MessageEvent<Parameters<typeof createTank>[0] | Order>) => {
  if ('scene' in data) {
    tank = createTank(data);
    return;
  }
  tank.run(data);
  postMessage(data.heights, { transfer: [data.heights.buffer] });
};
