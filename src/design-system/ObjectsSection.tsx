"use client";

import { type ReactNode } from "react";
import { bubbleProps, createBubble, createShape, createText, SHAPE, shapeProps, SPEECH_BUBBLE, TEXT, textProps, withProps } from "@/core/model";
import { BubbleSettings } from "@/features/objects/BubbleSettings";
import { SettingsHeader } from "@/features/objects/ObjectSettings";
import { ObjectTile } from "@/features/objects/ObjectTile";
import { ShapeSettings } from "@/features/objects/ShapeSettings";
import { TextSettings } from "@/features/objects/TextSettings";
import { ObjectIcon } from "@/studio/ObjectIcon";
import { Section, Specimen } from "./Specimen";

const nothing = () => {};

export function ObjectsSection() {
  return (
    <Section id="objects" meta="src/features/objects. Objects are data: createBubble, createText, createShape from @/core/model; settings edit props through set (one undo step) and type (typing)." title="Objects" intro="The Objects tab: icons to drag onto the picture. A picked object's settings float by it (ObjectFloat), with no labels but the colour rows'.">
      <Specimen label="Object tiles" meta="<ObjectTile label icon={<ObjectIcon kind size={34} coloured />} disabled onPlace /> inside .nsc-objects-panel .tiles. Drag onto the picture, or click: pointer events, no drag library." studio>
        <div className="nsc-objects-panel">
          <div className="tiles">
            <ObjectTile label="Speech bubble" icon={<ObjectIcon kind={SPEECH_BUBBLE} size={34} coloured />} onPlace={nothing} />
            <ObjectTile label="Text" icon={<ObjectIcon kind={TEXT} size={34} coloured />} onPlace={nothing} />
            <ObjectTile label="Shape" icon={<ObjectIcon kind={SHAPE} size={34} coloured />} onPlace={nothing} />
            <ObjectTile label="Disabled" icon={<ObjectIcon kind={SHAPE} size={34} coloured />} disabled onPlace={nothing} />
          </div>
        </div>
      </Specimen>
      <Specimen label="Speech bubble settings" meta="BubbleSettings props, set, type. Shown in .nsc-object-float (ObjectFloat.tsx) with SettingsHeader, floating by the picked object. No labels except on colour rows." note="the real BubbleSettings, in the floating panel" basis="44rem" studio>
        <FloatCard name="Speech bubble">
          <BubbleSettings props={bubbleProps(withProps(createBubble(), { text: "Hello!" }))} set={nothing} type={nothing} />
        </FloatCard>
      </Specimen>
      <Specimen label="Text settings" meta="TextSettings props, set, type, in the same floating panel." basis="32rem" studio>
        <FloatCard name="Text">
          <TextSettings props={textProps(createText("THE END"))} set={nothing} type={nothing} />
        </FloatCard>
      </Specimen>
      <Specimen label="Shape settings" meta="ShapeSettings props, set, type, in the same floating panel." basis="32rem" studio>
        <FloatCard name="Arrow">
          <ShapeSettings props={shapeProps(createShape("arrow"))} set={nothing} type={nothing} />
        </FloatCard>
      </Specimen>
    </Section>
  );
}

// The floating object settings panel as ObjectSettings draws it (that one needs an open animation),
// with its real header, in place on the page instead of fixed by an object.
function FloatCard({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="nsc-object-float ds-in-place">
      <section className="settings" aria-label={`${name} settings`}>
        <SettingsHeader name={name} />
        {children}
      </section>
    </div>
  );
}
