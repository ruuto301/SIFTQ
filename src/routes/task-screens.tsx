import type { Context, Hono } from "hono";
import type { JSX } from "hono/jsx/jsx-runtime";
import {
  Layout,
} from "../components/Layout";
import { OptionMenu } from "../components/OptionMenu";
import { TaskMeta } from "../components/TaskMeta";
import type { NewTaskState } from "../components/NewTaskMeta";
import { DshChatPage } from "../views/DshChatPage";
import { DsPage } from "../views/DsPage";
import { TaskListPage } from "../views/TaskListPage";
import { NewTaskForm, TaskDetailPage, TaskVersionInput } from "../views/TaskFormPage";
import { pageNav } from "../views/navigation";
import { NAV_SCREENS } from "../screens";
import type { ActiveKey } from "../screens";
import { FIRST_TASK_ORDER, changeTaskStatus, changeTaskWorking, createTask, err, isTaskStatus, tasksShiftedForFirstPlace } from "../task";
import type { DomainError, Result, Task, TaskStatus } from "../task";
import {
  TASK_STATUS_FILTERS,
  filterTasks,
  paginateTasks,
  parsePageParam,
  parseTaskListQuery,
  taskTextFilter,
  taskWorkingFilter,
} from "../task-list";
import type { TaskFilter, TaskWorkingFilter } from "../task-list";
import {
  isInvalidTaskDescription,
  isInvalidTaskTitle,
  parseTaskVersion,
  readTaskFields,
} from "../task-input";
import type { ParsedBody } from "../task-input";
import type { AppEnv } from "../app-env";
import type { TaskRepository } from "../repository/task-repository";
import type { DsMemoRepository } from "../repository/ds-memo-repository";

type Repository = (c: Context<AppEnv>) => TaskRepository;
type DsMemoRepositoryFactory = (c: Context<AppEnv>) => DsMemoRepository;

function activePage(path: string): ActiveKey {
  const match = NAV_SCREENS.find((screen) => path === screen.path || path.startsWith(`${screen.path}/`));
  return match?.activeKey ?? "tasks";
}

function renderPage(c: Context<AppEnv>, content: JSX.Element) {
  if (c.req.header("HX-Request")) return c.html(content);
  c.header("cache-control", "private, no-store");
  return c.html(<Layout active={activePage(c.req.path)}>{content}</Layout>);
}

function createTaskAtBoundary({
  title,
  description,
  status,
}: {
  title: string;
  description: string;
  status?: TaskStatus;
}) {
  const now = new Date().toISOString();
  return createTask({
    id: crypto.randomUUID(),
    owner_id: "local",
    title,
    description,
    ...(status === undefined ? {} : { status }),
    created_at: now,
    updated_at: now,
  });
}

async function findTask(c: Context<AppEnv>, repository: Repository, id: string): Promise<Task | undefined> {
  const result = await repository(c).find(id, "local");
  return result.ok ? result.value : undefined;
}

async function persistTask(c: Context<AppEnv>, repository: Repository, updated: Task): Promise<Task | null> {
  const result = await repository(c).update(updated);
  return result.ok ? result.value : null;
}

async function routeTask(c: Context<AppEnv>, repository: Repository): Promise<Task | undefined> {
  const id = c.req.param("id");
  return id === undefined ? undefined : findTask(c, repository, id);
}

function taskTextError(title: string, description: string): string | undefined {
  if (isInvalidTaskTitle(title)) return "Title is required and must be 256 characters or fewer.";
  if (isInvalidTaskDescription(description)) return "Description must be 16,384 characters or fewer.";
  return undefined;
}

function detailListStatus(c: Context<AppEnv>): TaskStatus {
  const status = c.req.query("status");
  return isTaskStatus(status) ? status : "do";
}

function ConflictPage({ taskId }: { taskId: string }) {
  return (
    <div class="error">
      <p>Task was updated elsewhere.</p>
      <a {...pageNav(`/tasks/${taskId}`)}>Load latest</a>
    </div>
  );
}

type TaskListRequest = {
  status: TaskStatus;
  working: TaskWorkingFilter | undefined;
  text: readonly string[];
  query: string;
};

function readWorkingParam(value: unknown): TaskWorkingFilter | undefined {
  if (value === "on" || value === "only") return "on";
  if (value === "off") return "off";
  return undefined;
}

function parseTaskListRequest(status: unknown, working: unknown, q: unknown): TaskListRequest {
  const parsed = parseTaskListQuery(q);
  const resolvedStatus: TaskStatus = parsed?.status ?? (isTaskStatus(status) ? status : "do");
  const resolvedWorking = parsed?.working ?? readWorkingParam(working);
  let query = `is:${resolvedStatus}`;
  if (resolvedWorking !== undefined) query += ` working:${resolvedWorking}`;
  if (parsed !== null && typeof q === "string") query = q.trim();
  return {
    status: resolvedStatus,
    working: resolvedWorking,
    text: parsed?.text ?? [],
    query,
  };
}

function taskListFilters(request: TaskListRequest): TaskFilter[] {
  return [
    TASK_STATUS_FILTERS[request.status],
    ...(request.working === undefined ? [] : [taskWorkingFilter(request.working)]),
    ...request.text.map(taskTextFilter),
  ];
}

function registerTaskListRoutes(app: Hono<AppEnv>) {
  app.get("/", (c) => c.redirect("/ideas"));

  app.get("/matrix", (c) => c.redirect("/tasks", 301));
}

function registerTaskListViewRoute(
  app: Hono<AppEnv>,
  repository: Repository,
) {
  app.get("/tasks", async (c) => {
    const result = await repository(c).list();
    if (!result.ok) return c.text("Internal Server Error", 500);
    const rawQuery = c.req.query("q");
    const listRequest = parseTaskListRequest(c.req.query("status"), c.req.query("working"), rawQuery);
    const filteredTasks = filterTasks(result.value, taskListFilters(listRequest));
    const requestedPage = parsePageParam(c.req.query("page")) ?? 1;
    const { pageTasks, currentPage, totalPages } = paginateTasks(filteredTasks, requestedPage);
    return renderPage(
      c,
      <TaskListPage
        tasks={pageTasks}
        status={listRequest.status}
        working={listRequest.working}
        query={listRequest.query}
        currentPage={currentPage}
        totalPages={totalPages}
        queryInUrl={rawQuery}
      />,
    );
  });
}

function registerTaskDetailRoutes(
  app: Hono<AppEnv>,
  repository: Repository,
) {
  app.get("/tasks/new", (c) => {
    const rawStatus = c.req.query("status");
    const state: NewTaskState = {
      status: isTaskStatus(rawStatus) ? rawStatus : "do",
    };
    return renderPage(c, <NewTaskForm state={state} />);
  });

  app.get("/tasks/:id", async (c) => {
    const task = await routeTask(c, repository);
    if (task === undefined) return c.notFound();
    return renderPage(
      c,
      <TaskDetailPage task={task} listStatus={detailListStatus(c)} />,
    );
  });

  app.get("/tasks/:id/chat", async (c) => {
    const task = await routeTask(c, repository);
    if (task === undefined) return c.notFound();
    const wsUrl = c.env.DSH_TRANSPORT_URL ?? "ws://127.0.0.1:8799";
    const workspace = c.env.DSH_WORKSPACE ?? "/mnt/c/projects";
    return renderPage(c, <DshChatPage task={task} wsUrl={wsUrl} workspace={workspace} />);
  });

  app.get("/tasks/:id/status/menu", async (c) => {
    const task = await routeTask(c, repository);
    if (task === undefined) return c.notFound();
    return c.html(<OptionMenu task={task} listStatus={detailListStatus(c)} />);
  });
}

function registerTaskCreateRoute(
  app: Hono<AppEnv>,
  repository: Repository,
) {
  app.post("/tasks", async (c) => {
    const body = await c.req.parseBody();
    const { title, description } = readTaskFields(body);
    const state: NewTaskState = {
      status: isTaskStatus(body["status"]) ? body["status"] : "do",
    };
    const error = taskTextError(title, description);
    if (error !== undefined) return c.html(<NewTaskForm state={state} error={error} />);
    const created = createTaskAtBoundary({
      title,
      description,
      status: state.status,
    });
    if (!created.ok) return c.text(`Invalid task: ${created.error.code}`, 400);
    const listed = await repository(c).list();
    if (!listed.ok) return c.text("Internal Server Error", 500);
    if (listed.value.length > 0) {
      const shifted = await repository(c).move(tasksShiftedForFirstPlace(listed.value));
      if (!shifted.ok) return c.text("Internal Server Error", 500);
    }
    const inserted = await repository(c).insert({ ...created.value, order: FIRST_TASK_ORDER });
    if (!inserted.ok) return c.text("Internal Server Error", 500);
    c.header("HX-Redirect", "/tasks");
    return c.body(null, 201);
  });
}

async function handleTaskUpdate(
  c: Context<AppEnv>,
  repository: Repository,
) {
  const task = await routeTask(c, repository);
  if (task === undefined) return c.notFound();
  const body = await c.req.parseBody();
  const { title, description } = readTaskFields(body);
  const version = parseTaskVersion(body["version"]);
  if (version === null) return c.text("Invalid version", 400);
  const error = taskTextError(title, description);
  if (error !== undefined) {
    return c.html(<TaskDetailPage task={task} error={error} listStatus={detailListStatus(c)} />);
  }
  const saved = await persistTask(c, repository, { ...task, title, description, version });
  if (saved === null) return c.html(<ConflictPage taskId={task.id} />, 409);
  if (c.req.header("HX-Request")) {
    c.header("HX-Redirect", "/tasks");
    return c.body(null);
  }
  return c.redirect("/tasks");
}

async function readTaskForm(
  c: Context<AppEnv>,
  repository: Repository,
): Promise<{ task: Task; body: ParsedBody } | null> {
  const task = await routeTask(c, repository);
  if (task === undefined) return null;
  return { task, body: await c.req.parseBody() };
}

type MetaAction = "status" | "working";

function applyMetaChange(action: MetaAction, task: Task, body: ParsedBody): Result<Task, DomainError> {
  if (action === "status") {
    const status = body["status"];
    return isTaskStatus(status) ? changeTaskStatus(task, status) : err({ code: "INVALID_STATUS" });
  }
  const working = body["working"];
  return working === "true" || working === "false"
    ? changeTaskWorking(task, working === "true")
    : err({ code: "INVALID_WORKING" });
}

async function handleTaskMetaChange(
  c: Context<AppEnv>,
  action: MetaAction,
  repository: Repository,
) {
  const form = await readTaskForm(c, repository);
  if (form === null) return c.notFound();
  const version = parseTaskVersion(form.body["version"]);
  if (version === null) return c.text("Invalid version", 400);
  const changed = applyMetaChange(action, form.task, form.body);
  if (!changed.ok) return c.text(`Invalid ${action}`, 400);
  return updateTaskMeta(c, repository, form.task, { ...changed.value, version }, detailListStatus(c));
}

function registerTaskEditRoutes(
  app: Hono<AppEnv>,
  repository: Repository,
) {
  app.post("/tasks/:id", (c) => handleTaskUpdate(c, repository));
  app.post("/tasks/:id/status", (c) => handleTaskMetaChange(c, "status", repository));
  app.post("/tasks/:id/working", (c) => handleTaskMetaChange(c, "working", repository));
}

function registerDsRoute(
  app: Hono<AppEnv>,
  dsMemoRepository: DsMemoRepositoryFactory,
) {
  app.get("/ds", async (c) => {
    const memo = await dsMemoRepository(c).get("local");
    if (!memo.ok) return c.text("Internal Server Error", 500);
    return renderPage(c, <DsPage memo={memo.value} />);
  });
}

export function registerTaskScreenRoutes(
  app: Hono<AppEnv>,
  repository: Repository,
  dsMemoRepository: DsMemoRepositoryFactory,
) {
  registerTaskListRoutes(app);
  registerTaskListViewRoute(app, repository);
  registerDsRoute(app, dsMemoRepository);
  registerTaskDetailRoutes(app, repository);
  registerTaskCreateRoute(app, repository);
  registerTaskEditRoutes(app, repository);
}

async function updateTaskMeta(
  c: Context<AppEnv>,
  repository: Repository,
  task: Task,
  updated: Task,
  listStatus: TaskStatus,
) {
  const saved = await persistTask(c, repository, updated);
  if (saved === null) return c.html(<ConflictPage taskId={task.id} />, 409);
  return c.html(
    <>
      <TaskMeta task={saved} listStatus={listStatus} />
      <TaskVersionInput version={saved.version} outOfBand />
    </>,
  );
}
