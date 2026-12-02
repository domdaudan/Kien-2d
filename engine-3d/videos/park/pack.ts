// Một tập "3d-cards" thành một VideoPack của engine: hai người trong công viên 3D, mọi thứ lấy từ dữ liệu của tập.
import type { VideoPack } from "../../engine/pack";
import { layersAt } from "../../engine/timing/layers";
import { makeActing } from "./acting";
import type { EpisodeData } from "./data";
import { makeOverlay } from "./overlay";
import { makeShots, makeWorld } from "./world";

export const parkPack = (d: EpisodeData): VideoPack => {
  const act = makeActing(d);
  const { shots, shotAt } = makeShots(d, act);
  const { ParkWorld, prepareAt, dofAt } = makeWorld(d, act, shots, shotAt);
  return {
    id: d.id,
    total: d.total,
    kit: { dir: d.id, names: [] },
    layersAt: (f) => layersAt(shots, {}, f),
    flashAt: null,
    lightOf: (id) => shots[id - 1].light,
    createWorld: () => new ParkWorld(),
    dofAt,
    prepare: prepareAt,
    overlay: makeOverlay(d, act, shotAt),
  };
};
