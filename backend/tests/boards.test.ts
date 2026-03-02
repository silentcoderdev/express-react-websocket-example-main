import request from "supertest";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createBoardApp } from "../src/app";
import { createDatabase, DatabaseClient } from "../src/db/createDatabase";
import { BoardEventBus } from "../src/events/BoardEventBus";
import { BoardRepository } from "../src/repositories/BoardRepository";
import { BoardService } from "../src/services/BoardService";

describe("Board API", () => {
  let database: DatabaseClient;
  let app: ReturnType<typeof createBoardApp>;

  beforeEach(() => {
    database = createDatabase(":memory:");
    const boardRepository = new BoardRepository(database);
    const boardService = new BoardService(
      boardRepository,
      10,
      new BoardEventBus()
    );

    app = createBoardApp({
      boardService,
      allowedOrigins: ["http://localhost:3000"],
    });
  });

  afterEach(() => {
    database.close();
  });

  it("creates nested boards and returns a navigable tree", async () => {
    const rootResponse = await request(app)
      .post("/api/boards")
      .send({ name: "Campaigns" })
      .expect(201);

    const childResponse = await request(app)
      .post("/api/boards")
      .send({
        name: "Spring Launch",
        parentId: rootResponse.body.data.id,
      })
      .expect(201);

    const treeResponse = await request(app).get("/api/boards").expect(200);

    expect(treeResponse.body.meta.totalBoards).toBe(2);
    expect(treeResponse.body.data).toHaveLength(1);
    expect(treeResponse.body.data[0]).toMatchObject({
      id: rootResponse.body.data.id,
      name: "Campaigns",
      depth: 1,
    });
    expect(treeResponse.body.data[0].children[0]).toMatchObject({
      id: childResponse.body.data.id,
      name: "Spring Launch",
      depth: 2,
    });
  });

  it("retrieves a single board subtree", async () => {
    const rootResponse = await request(app)
      .post("/api/boards")
      .send({ name: "Client Work" })
      .expect(201);

    const childResponse = await request(app)
      .post("/api/boards")
      .send({
        name: "Photography",
        parentId: rootResponse.body.data.id,
      })
      .expect(201);

    await request(app)
      .post("/api/boards")
      .send({
        name: "Selects",
        parentId: childResponse.body.data.id,
      })
      .expect(201);

    const subtreeResponse = await request(app)
      .get(`/api/boards/${childResponse.body.data.id}`)
      .expect(200);

    expect(subtreeResponse.body.data).toMatchObject({
      id: childResponse.body.data.id,
      name: "Photography",
      depth: 2,
    });
    expect(subtreeResponse.body.data.children).toHaveLength(1);
    expect(subtreeResponse.body.data.children[0]).toMatchObject({
      name: "Selects",
      depth: 3,
    });
  });

  it("rejects board creation beyond the configured max depth", async () => {
    let parentId: number | null = null;

    for (let level = 1; level <= 10; level += 1) {
      const response = await request(app)
        .post("/api/boards")
        .send({
          name: `Level ${level}`,
          parentId,
        })
        .expect(201);

      parentId = response.body.data.id;
    }

    const tooDeepResponse = await request(app)
      .post("/api/boards")
      .send({
        name: "Level 11",
        parentId,
      })
      .expect(422);

    expect(tooDeepResponse.body.error.code).toBe("max_depth_exceeded");
  });

  it("moves boards when valid and blocks illegal moves", async () => {
    const sourceRoot = await request(app)
      .post("/api/boards")
      .send({ name: "Source" })
      .expect(201);

    const sourceChild = await request(app)
      .post("/api/boards")
      .send({
        name: "Source Child",
        parentId: sourceRoot.body.data.id,
      })
      .expect(201);

    const sourceGrandchild = await request(app)
      .post("/api/boards")
      .send({
        name: "Source Grandchild",
        parentId: sourceChild.body.data.id,
      })
      .expect(201);

    const destinationRoot = await request(app)
      .post("/api/boards")
      .send({ name: "Destination" })
      .expect(201);

    let deepParentId = destinationRoot.body.data.id;
    for (let level = 1; level <= 8; level += 1) {
      const response = await request(app)
        .post("/api/boards")
        .send({
          name: `Destination ${level}`,
          parentId: deepParentId,
        })
        .expect(201);

      deepParentId = response.body.data.id;
    }

    const cycleResponse = await request(app)
      .patch(`/api/boards/${sourceChild.body.data.id}/move`)
      .send({
        parentId: sourceGrandchild.body.data.id,
      })
      .expect(409);

    expect(cycleResponse.body.error.code).toBe("invalid_move");

    await request(app)
      .patch(`/api/boards/${sourceChild.body.data.id}/move`)
      .send({
        parentId: destinationRoot.body.data.id,
      })
      .expect(200);

    const depthResponse = await request(app)
      .patch(`/api/boards/${sourceChild.body.data.id}/move`)
      .send({
        parentId: deepParentId,
      })
      .expect(422);

    expect(depthResponse.body.error.code).toBe("max_depth_exceeded");
  });

  it("deletes a board and cascades to every descendant", async () => {
    const rootResponse = await request(app)
      .post("/api/boards")
      .send({ name: "Root" })
      .expect(201);

    const childResponse = await request(app)
      .post("/api/boards")
      .send({
        name: "Child",
        parentId: rootResponse.body.data.id,
      })
      .expect(201);

    const grandchildResponse = await request(app)
      .post("/api/boards")
      .send({
        name: "Grandchild",
        parentId: childResponse.body.data.id,
      })
      .expect(201);

    const deleteResponse = await request(app)
      .delete(`/api/boards/${rootResponse.body.data.id}`)
      .expect(200);

    expect(deleteResponse.body.data.deletedBoardIds).toEqual([
      rootResponse.body.data.id,
      childResponse.body.data.id,
      grandchildResponse.body.data.id,
    ]);

    const treeResponse = await request(app).get("/api/boards").expect(200);
    expect(treeResponse.body.data).toEqual([]);
  });
});
