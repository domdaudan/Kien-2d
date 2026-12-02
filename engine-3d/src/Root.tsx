import React from "react";
import { Composition } from "remotion";
import { createShort } from "../engine/render/Short";
import { FILMS, PACKS } from "../videos/registry";

export const Root: React.FC = () => (
  <>
    {FILMS.map((f) => <Composition key={f.id} id={f.id} component={f.component} durationInFrames={f.total} fps={30} width={1080} height={1920} />)}
    {PACKS.map((p) => <Composition key={p.id} id={p.id} component={createShort(p)} durationInFrames={p.total} fps={30} width={1080} height={1920} />)}
  </>
);
