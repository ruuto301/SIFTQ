import type { JSX } from "hono/jsx/jsx-runtime";

export function pageNav(path: string) {
  return {
    href: path,
    "hx-get": path,
    "hx-target": "#page",
    "hx-swap": "innerHTML",
    "hx-push-url": "true",
  };
}

export function NewTaskLink(): JSX.Element {
  return (
    <a class="button primary" {...pageNav("/tasks/new")}>
      New task
    </a>
  );
}
