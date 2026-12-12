import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { addFrames, createHistory, deleteFrames, duplicateFrames, nudgeFrames, reorderFrames, setAdjusts, setElements, setElementsOf, setFps, setHold, setOverlays, setSafeZone, setSkipped, setSounds, setTransforms, type History } from "@/core/commands";
import { createBubble, createFrame, createOverlay, createProject, createSoundClip, createText, moveIds, moveOverlay, moveSoundClip, clampSafeZone, overlaysOf, safeZoneOf, soundsOf, withProps, type Project, type ProjectRepository } from "@/core/model";
import { openStudioDb, type StudioDb } from "@/adapters/storage/db";
import { createDexieRepository } from "@/adapters/storage/dexieRepository";

// The frame commands against real storage: do → undo → redo must land on exactly the saved
// state it started from, every time.

let db: StudioDb;
let repository: ProjectRepository;
let history: History;
let project: Project;

beforeEach(async () => {
  db = openStudioDb(`test-${crypto.randomUUID()}`);
  repository = createDexieRepository(db);
  history = createHistory(repository);
  project = createProject({ name: "Dino walk" });
  await repository.createProject(project);
});

afterEach(() => db.delete());

const capture = () => {
  const imageId = crypto.randomUUID();
  const frame = createFrame(project.id, imageId);
  return addFrames(project.id, {
    frames: [frame],
    images: [{ id: imageId, projectId: project.id, blob: new Blob(["jpeg"]), width: 1280, height: 720, createdAt: 0 }],
    thumbs: [{ imageId, projectId: project.id, blob: new Blob(["thumb"]) }],
  });
};

const order = async () => (await repository.getProject(project.id))?.frameIds ?? [];
const frameCount = async () => (await repository.loadProject(project.id))?.frames.length;

async function takePictures(count: number): Promise<string[]> {
  for (let i = 0; i < count; i++) await history.run(capture());
  return order();
}

describe("addFrames (a capture)", () => {
  it("adds the picture; undo takes it out, keeping its photo; redo puts it back", async () => {
    const [id] = await takePictures(1);
    const imageId = (await repository.loadProject(project.id))?.frames[0].imageId ?? "";

    await history.undo();
    expect(await order()).toEqual([]);
    expect(await frameCount()).toBe(0);
    expect(await repository.getImage(imageId)).toBeDefined();

    await history.redo();
    expect(await order()).toEqual([id]);
    expect(await repository.getThumb(imageId)).toBeDefined();
  });
});

describe("addFrames at a place", () => {
  it("puts the capture where it's asked and selects it; undo and redo keep that place", async () => {
    const ids = await takePictures(3);
    const imageId = crypto.randomUUID();
    const frame = createFrame(project.id, imageId);
    const command = addFrames(project.id, {
      frames: [frame],
      images: [{ id: imageId, projectId: project.id, blob: new Blob(["jpeg"]), width: 1280, height: 720, createdAt: 0 }],
      thumbs: [{ imageId, projectId: project.id, blob: new Blob(["thumb"]) }],
      at: 1,
    });
    expect(await history.run(command)).toEqual({ select: [frame.id] });
    expect(await order()).toEqual([ids[0], frame.id, ids[1], ids[2]]);
    await history.undo();
    expect(await order()).toEqual(ids);
    await history.redo();
    expect(await order()).toEqual([ids[0], frame.id, ids[1], ids[2]]);
  });
});

describe("duplicateFrames", () => {
  const frames = async () => (await repository.loadProject(project.id))?.frames ?? [];
  const byId = async (id: string) => (await frames()).find((frame) => frame.id === id);

  it("puts each copy right after its source, and selects the copies", async () => {
    const ids = await takePictures(3);
    const sources = (await frames()).filter((frame) => frame.id !== ids[1]);
    const result = await history.run(duplicateFrames(project.id, sources, ids));
    const now = await order();
    expect(now).toHaveLength(5);
    expect([now[0], now[2], now[3]]).toEqual([ids[0], ids[1], ids[2]]);
    expect(result).toEqual({ select: [now[1], now[4]] });
    expect((await byId(now[1]))?.imageId).toBe((await byId(ids[0]))?.imageId);
    expect((await byId(now[4]))?.imageId).toBe((await byId(ids[2]))?.imageId);
  });

  it("makes copies that look exactly like their source, and costs no storage", async () => {
    const [id] = await takePictures(1);
    const source = { ...(await byId(id))!, hold: 4, transform: { x: 0.2, y: -0.1, scale: 1.5, rotation: 8, flipX: true, flipY: false }, adjust: { brightness: 1.2, contrast: 0.9 } };
    await db.frames.put(source);   // as if moved, zoomed and brightened (those editors come later)
    const imagesBefore = await db.images.count();

    await history.run(duplicateFrames(project.id, [source], [id]));
    const copy = await byId((await order())[1]);
    expect({ ...copy, id: source.id }).toEqual(source);
    expect(await db.images.count()).toBe(imagesBefore);
    expect(await db.thumbs.count()).toBe(imagesBefore);
  });

  it("undo removes the copies and selects the sources; redo brings the same copies back", async () => {
    const ids = await takePictures(2);
    await history.run(duplicateFrames(project.id, await frames(), ids));
    const duplicated = await order();
    expect(await history.undo()).toEqual({ select: ids });
    expect(await order()).toEqual(ids);
    await history.redo();
    expect(await order()).toEqual(duplicated);
  });

  it("isn't recorded when there's nothing to copy", async () => {
    await expect(history.run(duplicateFrames(project.id, [], []))).rejects.toThrow();
    expect(history.state().canUndo).toBe(false);
  });
});

describe("reorderFrames", () => {
  it("saves the new order; undo puts the old one back; redo again", async () => {
    const ids = await takePictures(4);
    const moved = moveIds(ids, [ids[0], ids[1]], 2);
    expect(await history.run(reorderFrames(project.id, ids, moved, [ids[0], ids[1]]))).toEqual({ select: [ids[0], ids[1]] });
    expect(await order()).toEqual([ids[2], ids[3], ids[0], ids[1]]);
    expect(history.state().undoLabel).toBe("Move 2 pictures");
    await history.undo();
    expect(await order()).toEqual(ids);
    await history.redo();
    expect(await order()).toEqual(moved);
    expect(await frameCount()).toBe(4);   // nothing added or lost
  });

  it("isn't recorded when the order stays the same", async () => {
    const ids = await takePictures(2);
    await expect(history.run(reorderFrames(project.id, ids, [...ids], [ids[0]]))).rejects.toThrow();
    expect(history.state().undoLabel).toBe("Take picture");
  });
});

describe("nudgeFrames", () => {
  it("moves pictures one place from the saved order, so quick presses add up; undo goes back one press at a time", async () => {
    const ids = await takePictures(4);
    const first = history.run(nudgeFrames(project.id, [ids[3]], -1));   // pressed twice before the first is saved
    const second = history.run(nudgeFrames(project.id, [ids[3]], -1));
    expect(await first).toEqual({ select: [ids[3]] });
    await second;
    expect(await order()).toEqual([ids[0], ids[3], ids[1], ids[2]]);
    expect(history.state().undoLabel).toBe("Move picture");
    await history.undo();
    expect(await order()).toEqual([ids[0], ids[1], ids[3], ids[2]]);
    await history.undo();
    expect(await order()).toEqual(ids);
    await history.redo();
    expect(await order()).toEqual([ids[0], ids[1], ids[3], ids[2]]);
  });

  it("isn't recorded at the end of the line", async () => {
    const ids = await takePictures(2);
    await expect(history.run(nudgeFrames(project.id, [ids[1]], 1))).rejects.toThrow();
    await expect(history.run(nudgeFrames(project.id, [ids[0]], -1))).rejects.toThrow();
    expect(history.state().undoLabel).toBe("Take picture");
  });
});

describe("setTransforms", () => {
  const transformOf = async (id: string) => (await repository.loadProject(project.id))?.frames.find((frame) => frame.id === id)?.transform;
  const moved = { x: 0.1, y: -0.05, scale: 1.5, rotation: 20, flipX: true, flipY: false };
  const still = { x: 0, y: 0, scale: 1, rotation: 0, flipX: false, flipY: false };

  it("moves pictures in one step; undo puts them all back; redo again", async () => {
    const [a, b] = await takePictures(2);
    expect(await history.run(setTransforms(project.id, [{ id: a, from: still, to: moved }, { id: b, from: still, to: moved }]))).toEqual({ select: [a, b] });
    expect(await transformOf(a)).toEqual(moved);
    expect(await transformOf(b)).toEqual(moved);
    expect(history.state().undoLabel).toBe("Move picture (2 pictures)");
    await history.undo();
    expect(await transformOf(a)).toEqual(still);
    await history.redo();
    expect(await transformOf(b)).toEqual(moved);
  });

  it("isn't recorded when nothing moved", async () => {
    const [a] = await takePictures(1);
    await expect(history.run(setTransforms(project.id, [{ id: a, from: still, to: { ...still } }]))).rejects.toThrow();
    expect(history.state().undoLabel).toBe("Take picture");
  });
});

describe("setAdjusts", () => {
  const adjustOf = async (id: string) => (await repository.loadProject(project.id))?.frames.find((frame) => frame.id === id)?.adjust;
  const normal = { brightness: 1, contrast: 1 };
  const brighter = { brightness: 1.3, contrast: 0.9 };

  it("changes brightness and contrast of several pictures in one step; undo and redo", async () => {
    const [a, b] = await takePictures(2);
    await history.run(setAdjusts(project.id, [{ id: a, from: normal, to: brighter }, { id: b, from: normal, to: brighter }], "Apply to all"));
    expect(await adjustOf(a)).toEqual(brighter);
    expect(await adjustOf(b)).toEqual(brighter);
    expect(history.state().undoLabel).toBe("Apply to all (2 pictures)");
    await history.undo();
    expect(await adjustOf(a)).toEqual(normal);
    await history.redo();
    expect(await adjustOf(b)).toEqual(brighter);
  });

  it("keeps values to 50-150%, and isn't recorded when nothing changed", async () => {
    const [a] = await takePictures(1);
    await history.run(setAdjusts(project.id, [{ id: a, from: normal, to: { brightness: 9, contrast: 0 } }]));
    expect(await adjustOf(a)).toEqual({ brightness: 1.5, contrast: 0.5 });
    await expect(history.run(setAdjusts(project.id, [{ id: a, from: normal, to: { ...normal } }]))).rejects.toThrow();
    expect(history.state().undoLabel).toBe("Change brightness");
  });
});

describe("setElements", () => {
  const elementsOf = async (id: string) => (await repository.loadProject(project.id))?.frames.find((frame) => frame.id === id)?.elements;

  it("adds, changes and removes a picture's bubbles, each one undo step", async () => {
    const [a] = await takePictures(1);
    const bubble = createBubble("speech");
    expect(await history.run(setElements(project.id, a, [], [bubble], "Add speech bubble"))).toEqual({ select: [a] });
    expect(await elementsOf(a)).toEqual([bubble]);

    const typed = withProps(bubble, { text: "Hello!" });
    await history.run(setElements(project.id, a, [bubble], [typed], "Change text"));
    expect((await elementsOf(a))?.[0].props.text).toBe("Hello!");
    await history.run(setElements(project.id, a, [typed], [], "Delete speech bubble"));
    expect(await elementsOf(a)).toEqual([]);

    await history.undo();
    expect(await elementsOf(a)).toEqual([typed]);
    await history.undo();
    expect(await elementsOf(a)).toEqual([bubble]);
    expect(history.state().undoLabel).toBe("Add speech bubble");
  });

  it("isn't recorded when nothing changed", async () => {
    const [a] = await takePictures(1);
    await expect(history.run(setElements(project.id, a, [], [], "Nothing"))).rejects.toThrow();
  });
});

describe("setSafeZone", () => {
  it("changes the safe zone's sides, kept in range; undo puts back the zone as it was", async () => {
    const before = clampSafeZone(safeZoneOf(project));   // the old band all round (none of its own yet), as saved
    await history.run(setSafeZone(project.id, before, { ...before, top: 0.25 }));
    expect((await repository.getProject(project.id))?.safeZone).toEqual({ ...before, top: 0.25 });
    await history.run(setSafeZone(project.id, { ...before, top: 0.25 }, { ...before, top: 0.25, left: -1 }));
    expect((await repository.getProject(project.id))?.safeZone).toEqual({ ...before, top: 0.25, left: 0 });   // past the edge: that side cuts nothing
    await history.undo();
    await history.undo();
    expect(safeZoneOf((await repository.getProject(project.id))!)).toEqual(before);
  });

  it("isn't recorded when it stays the same", async () => {
    const zone = safeZoneOf(project);
    await expect(history.run(setSafeZone(project.id, zone, { ...zone }))).rejects.toThrow();
    expect(history.state().canUndo).toBe(false);
  });
});

describe("setFps", () => {
  it("changes the speed; undo puts it back", async () => {
    await history.run(setFps(project.id, 8, 12));
    expect((await repository.getProject(project.id))?.fps).toBe(12);
    await history.undo();
    expect((await repository.getProject(project.id))?.fps).toBe(8);
  });

  it("isn't recorded when the speed stays the same", async () => {
    await expect(history.run(setFps(project.id, 8, 8))).rejects.toThrow();
    expect(history.state().canUndo).toBe(false);
  });
});

describe("setHold", () => {
  const holds = async () => {
    const loaded = await repository.loadProject(project.id);
    return (loaded?.project.frameIds ?? []).map((id) => loaded?.frames.find((frame) => frame.id === id)?.hold);
  };

  it("changes lengths in one step; undo puts them all back; redo again", async () => {
    const [a, b, c] = await takePictures(3);
    const result = await history.run(setHold(project.id, [{ id: a, from: 1, to: 4 }, { id: c, from: 1, to: 2 }]));
    expect(result).toEqual({ select: [a, c] });
    expect(await holds()).toEqual([4, 1, 2]);
    expect(history.state().undoLabel).toBe("Change length of 2 pictures");

    await history.undo();
    expect(await holds()).toEqual([1, 1, 1]);
    await history.redo();
    expect(await holds()).toEqual([4, 1, 2]);
    expect(await order()).toEqual([a, b, c]);   // lengths only, never the order
  });

  it("never saves a length under 1 tick", async () => {
    const [a] = await takePictures(1);
    await history.run(setHold(project.id, [{ id: a, from: 1, to: -3 }]));
    expect(await holds()).toEqual([1]);
  });

  it("isn't recorded when nothing changes", async () => {
    await expect(history.run(setHold(project.id, []))).rejects.toThrow();
    expect(history.state().canUndo).toBe(false);
  });
});

describe("deleteFrames", () => {
  it("deletes pictures; undo puts them back in place; redo deletes them again", async () => {
    const ids = await takePictures(5);
    await history.run(deleteFrames(project.id, [ids[1], ids[3], ids[4]]));
    expect(await order()).toEqual([ids[0], ids[2]]);
    expect(await frameCount()).toBe(2);

    await history.undo();
    expect(await order()).toEqual(ids);
    expect(await frameCount()).toBe(5);

    await history.redo();
    expect(await order()).toEqual([ids[0], ids[2]]);
    await history.undo();
    expect(await order()).toEqual(ids);
  });

  it("three deletes, three undos: back where it started", async () => {
    const ids = await takePictures(4);
    for (const id of [ids[0], ids[2], ids[3]]) await history.run(deleteFrames(project.id, [id]));
    expect(await order()).toEqual([ids[1]]);
    for (let i = 0; i < 3; i++) await history.undo();
    expect(await order()).toEqual(ids);
  });

  it("keeps every frame's settings through the round trip", async () => {
    const [id] = await takePictures(1);
    const before = (await repository.loadProject(project.id))?.frames[0];
    await history.run(deleteFrames(project.id, [id]));
    await history.undo();
    expect((await repository.loadProject(project.id))?.frames[0]).toEqual(before);
  });

  it("isn't recorded when the pictures are already gone", async () => {
    const ids = await takePictures(2);
    await history.run(deleteFrames(project.id, [ids[0]]));
    await expect(history.run(deleteFrames(project.id, [ids[0]]))).rejects.toThrow();
    await history.undo();
    expect(await order()).toEqual(ids);
    expect(history.state().canUndo).toBe(true);   // the capture before it, not a do-nothing step
    expect(history.state().undoLabel).toBe("Take picture");
  });

  it("selects the restored pictures on undo", async () => {
    const ids = await takePictures(3);
    await history.run(deleteFrames(project.id, [ids[0], ids[2]]));
    expect(await history.undo()).toEqual({ select: [ids[0], ids[2]] });
  });

  it("undo then a capture: redo is gone, and the deleted pictures came back", async () => {
    const ids = await takePictures(2);
    await history.run(deleteFrames(project.id, [ids[0]]));
    await history.undo();
    await history.run(capture());
    expect(history.state().canRedo).toBe(false);
    expect((await order()).slice(0, 2)).toEqual(ids);
  });
});

describe("setOverlays (step 24)", () => {
  const saved = async () => overlaysOf(await repository.getProject(project.id));

  it("adds, moves and removes overlays, each one undo step, and leaves the pictures alone", async () => {
    const [a] = await takePictures(1);
    const title = createOverlay(createText("THE END"), 0, 16);
    await history.run(setOverlays(project.id, [], [title], "Add text"));
    expect(await saved()).toEqual([title]);
    const later = moveOverlay(title, 8);
    await history.run(setOverlays(project.id, [title], [later], "Move text"));
    await history.run(setOverlays(project.id, [later], [], "Delete text"));
    expect(await saved()).toEqual([]);

    await history.undo();
    expect(await saved()).toEqual([later]);
    await history.undo();
    expect(await saved()).toEqual([title]);
    expect((await order())).toEqual([a]);   // the pictures never moved
  });

  it("isn't recorded when nothing changed", async () => {
    const title = createOverlay(createText("Hi"), 0, 8);
    await expect(history.run(setOverlays(project.id, [title], [title], "Move text"))).rejects.toThrow();
    expect(history.state().canUndo).toBe(false);
  });

  it("stays at its time when pictures are deleted before it", async () => {
    const [a, b] = await takePictures(2);
    const title = createOverlay(createText("Hi"), 2, 4);
    await history.run(setOverlays(project.id, [], [title], "Add text"));
    await history.run(deleteFrames(project.id, [a]));
    expect(await saved()).toEqual([title]);
    await history.undo();   // undoing the delete doesn't touch it either
    expect(await saved()).toEqual([title]);
    expect(await order()).toEqual([a, b]);
  });
});

describe("setSounds (step 29b)", () => {
  const saved = async () => soundsOf(await repository.getProject(project.id));

  it("adds, moves and removes sounds, each one undo step, and leaves the pictures and overlays alone", async () => {
    const [a] = await takePictures(1);
    const title = createOverlay(createText("Hi"), 0, 8);
    await history.run(setOverlays(project.id, [], [title], "Add text"));
    const boing = createSoundClip("cartoon/boing", 4);
    await history.run(setSounds(project.id, [], [boing], "Add Boing"));
    const later = moveSoundClip(boing, 3);
    await history.run(setSounds(project.id, [boing], [later], "Move Boing"));
    await history.run(setSounds(project.id, [later], [], "Delete Boing"));
    expect(await saved()).toEqual([]);

    await history.undo();
    expect(await saved()).toEqual([later]);
    await history.undo();
    expect(await saved()).toEqual([boing]);
    expect(await order()).toEqual([a]);
    expect(overlaysOf(await repository.getProject(project.id))).toEqual([title]);
  });

  it("isn't recorded when nothing changed", async () => {
    const boing = createSoundClip("cartoon/boing", 0);
    await expect(history.run(setSounds(project.id, [boing], [boing], "Move Boing"))).rejects.toThrow();
    expect(history.state().canUndo).toBe(false);
  });
});

describe("setElementsOf (pasting onto several pictures)", () => {
  const elementsOf = async (id: string) => (await repository.loadProject(project.id))?.frames.find((frame) => frame.id === id)?.elements;

  it("changes several pictures' objects in one step; one undo puts them all back", async () => {
    const [a, b, c] = await takePictures(3);
    const bubble = createBubble("speech");
    const copy = { ...bubble, id: "copy" };
    await history.run(setElementsOf(project.id, [{ frameId: a, from: [], to: [bubble] }, { frameId: c, from: [], to: [copy] }], "Paste speech bubble"));
    expect(await elementsOf(a)).toEqual([bubble]);
    expect(await elementsOf(b)).toEqual([]);
    expect(await elementsOf(c)).toEqual([copy]);
    await history.undo();
    expect(await elementsOf(a)).toEqual([]);
    expect(await elementsOf(c)).toEqual([]);
  });

  it("isn't recorded when nothing changed", async () => {
    const [a] = await takePictures(1);
    await expect(history.run(setElementsOf(project.id, [{ frameId: a, from: [], to: [] }], "Paste"))).rejects.toThrow();
    expect(history.state().undoLabel).toBe("Take picture");   // the step before it, nothing new
  });
});

describe("setSkipped", () => {
  const skippedOf = async (id: string) => (await repository.loadProject(project.id))?.frames.find((frame) => frame.id === id)?.skipped === true;

  it("skips pictures, keeping them on the timeline; undo brings them back, redo skips again", async () => {
    const [a, b, c] = await takePictures(3);
    await history.run(setSkipped(project.id, [{ id: a, from: false, to: true }, { id: c, from: false, to: true }]));
    expect([await skippedOf(a), await skippedOf(b), await skippedOf(c)]).toEqual([true, false, true]);
    expect(await order()).toEqual([a, b, c]);   // still there
    expect(history.state().undoLabel).toBe("Skip picture (2 pictures)");
    await history.undo();
    expect([await skippedOf(a), await skippedOf(c)]).toEqual([false, false]);
    await history.redo();
    expect(await skippedOf(a)).toBe(true);
    await history.run(setSkipped(project.id, [{ id: a, from: true, to: false }]));
    expect(await skippedOf(a)).toBe(false);
    expect(history.state().undoLabel).toBe("Play picture again");
  });

  it("isn't recorded when nothing changes", async () => {
    const [a] = await takePictures(1);
    await expect(history.run(setSkipped(project.id, [{ id: a, from: false, to: false }]))).rejects.toThrow();
  });
});
