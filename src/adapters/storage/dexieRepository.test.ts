import "fake-indexeddb/auto";   // an in-memory IndexedDB for Node, installed as the global `indexedDB`
import Dexie from "dexie";
import { afterEach, describe, expect, it } from "vitest";
import { createFrame, createProject } from "@/core/model";
import { openStudioDb, type StudioDb } from "@/adapters/storage/db";
import { createDexieRepository } from "@/adapters/storage/dexieRepository";
import { describeRepositoryContract } from "@/adapters/storage/repositoryContract";

const opened: StudioDb[] = [];

// A new database per test (unique name), deleted afterwards, so tests never share data.
function freshDb(): StudioDb {
  const db = openStudioDb(`test-${crypto.randomUUID()}`);
  opened.push(db);
  return db;
}

afterEach(async () => {
  await Promise.all(opened.splice(0).map((db) => db.delete()));
});

describe("frames saved before speech bubbles (step 23)", () => {
  it("read as having no bubbles", async () => {
    const db = openStudioDb(`old-${crypto.randomUUID()}`);
    const repository = createDexieRepository(db);
    const project = createProject();
    await repository.createProject(project);
    const old: Partial<ReturnType<typeof createFrame>> = createFrame(project.id, "img");
    delete old.elements;   // the shape before step 23
    await db.frames.put(old as never);
    await repository.updateProject(project.id, { frameIds: [old.id!] });
    expect((await repository.loadProject(project.id))?.frames[0].elements).toEqual([]);
    await db.delete();
  });
});

describeRepositoryContract("Dexie", async () => {
  let clock = 0;
  return { repository: createDexieRepository(freshDb(), () => clock), tick: (ms = 1) => { clock += ms; } };
});

describe("Dexie database", () => {
  it("has the version 2 tables and indexes: version 1's and the recordings (step 33)", async () => {
    const db = freshDb();
    await db.open();
    expect(db.verno).toBe(2);
    expect(db.tables.map((table) => table.name).sort()).toEqual(["frames", "images", "projects", "recordings", "thumbs"]);
    expect(db.frames.schema.indexes.map((index) => index.name)).toEqual(["projectId"]);
    expect(db.thumbs.schema.primKey.name).toBe("imageId");
    expect(db.recordings.schema.indexes.map((index) => index.name)).toEqual(["projectId"]);
  });

  it("opens a version 1 database, as browsers have it, with its animations and room for recordings", async () => {
    const name = `v1-${crypto.randomUUID()}`;
    const old = new Dexie(name);
    old.version(1).stores({ projects: "id, updatedAt", frames: "id, projectId", images: "id, projectId", thumbs: "imageId, projectId" });
    const project = createProject({ name: "Before recordings" });
    await old.table("projects").add(project);
    old.close();

    const db = openStudioDb(name);
    opened.push(db);
    const repository = createDexieRepository(db);
    expect((await repository.getProject(project.id))?.name).toBe("Before recordings");
    await repository.addRecording({ id: "r1", projectId: project.id, blob: new Blob(["audio"]), name: "My sound 1", seconds: 1, createdAt: 0 });
    expect(await repository.listRecordings(project.id)).toHaveLength(1);
  });

  it("rolls back every table when one write in a transaction fails", async () => {
    const db = freshDb();
    const repository = createDexieRepository(db);
    const project = createProject();
    await repository.createProject(project);
    const frame = createFrame(project.id, "img-1");
    // A thumb without its primary key makes bulkPut fail after the image was already written.
    const broken = { projectId: project.id, blob: new Blob() } as unknown as { imageId: string; projectId: string; blob: Blob };
    const image = { id: "img-1", projectId: project.id, blob: new Blob(), width: 1, height: 1, createdAt: 0 };

    await expect(repository.insertFrames(project.id, { frames: [frame], images: [image], thumbs: [broken] })).rejects.toThrow();

    expect(await db.images.count()).toBe(0);
    expect(await db.frames.count()).toBe(0);
    expect((await db.projects.get(project.id))?.frameIds).toEqual([]);
  });
});
