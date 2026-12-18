import type { Context, Hono } from "hono";
import type { JSX } from "hono/jsx/jsx-runtime";
import { Layout } from "../components/Layout";
import { IdeaTopbar, IdeasPage } from "../views/IdeasPage";
import type { IdeaState } from "../views/IdeasPage";
import { isIdeaFilter } from "../idea";
import { ideaAttachmentsOutsideBody } from "../idea-attachment";
import type { IdeaFilter, IdeaNoteQuery } from "../idea";
import type { AppEnv } from "../app-env";
import type { IdeaBoardRepository } from "../repository/idea-board-repository";

const OWNER_ID = "local";

type Repository = (c: Context<AppEnv>) => IdeaBoardRepository;

function renderIdeaPage(c: Context<AppEnv>, state: IdeaState, content: JSX.Element) {
  if (c.req.header("HX-Request")) return c.html(content);
  c.header("cache-control", "private, no-store");
  return c.html(
    <Layout active="ideas" topbar={<IdeaTopbar state={state} />}>
      {content}
    </Layout>,
  );
}

/** `all` stays accepted as the legacy alias of the default notes view. */
function readFilter(value: unknown): IdeaFilter {
  if (value === "all") return "notes";
  return isIdeaFilter(value) ? value : "notes";
}

function listQuery(state: IdeaState): IdeaNoteQuery {
  const text = state.query.trim();
  return {
    filter: state.filter,
    ...(text === "" ? {} : { text }),
  };
}

function groupByNoteId<T extends { readonly note_id: string }>(
  items: readonly T[],
): Record<string, readonly T[]> {
  const grouped: Record<string, T[]> = {};
  for (const item of items) {
    const group = grouped[item.note_id];
    if (group === undefined) grouped[item.note_id] = [item];
    else group.push(item);
  }
  return grouped;
}

export function registerIdeaScreenRoutes(app: Hono<AppEnv>, repository: Repository) {
  app.get("/ideas", async (c) => {
    const filter = readFilter(c.req.query("filter"));
    const query = c.req.query("q") ?? "";
    const state: IdeaState = { filter, query };
    const board = await repository(c).loadBoard(OWNER_ID, listQuery(state));
    if (!board.ok) return c.text("Internal Server Error", 500);
    const { notes, counts, images: listedImages, attachments: listedAttachments } = board.value;
    const images = groupByNoteId(listedImages);
    const storedAttachments = groupByNoteId(listedAttachments);
    // 本文が参照する添付はインライン画像として描くので、添付欄には出さない。
    const attachments = Object.fromEntries(
      notes.map((note) => [
        note.id,
        ideaAttachmentsOutsideBody(note.body, storedAttachments[note.id] ?? []),
      ]),
    );
    return renderIdeaPage(
      c,
      state,
      <IdeasPage
        notes={notes}
        counts={counts}
        state={state}
        images={images}
        attachments={attachments}
      />,
    );
  });
}
