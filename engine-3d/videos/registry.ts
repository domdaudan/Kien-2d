import type React from "react";
import type { VideoPack } from "../engine/pack";
import { EPISODES } from "./park/data";
import { parkPack } from "./park/pack";

export type Film = { id: string; component: React.FC; total: number };

/** Mỗi tập "render": "3d-cards" trong ../projects là một composition, tên là slug của tập. */
export const PACKS: VideoPack[] = EPISODES.map(parkPack);

export const FILMS: Film[] = [];
