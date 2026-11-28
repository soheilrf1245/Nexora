"use client";

import { DndContext, PointerSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import Link from "next/link";
import { useTransition } from "react";

import { TASK_PRIORITY_LABELS, TASK_STATUS_LABELS } from "@/config/labels";
import { moveTaskAction } from "@/modules/work/actions";

type Card = { id: string; title: string; priority: keyof typeof TASK_PRIORITY_LABELS };

export function KanbanBoard({
  slug,
  projectId,
  columns,
}: {
  slug: string;
  projectId: string;
  columns: Array<{ status: keyof typeof TASK_STATUS_LABELS; tasks: Card[] }>;
}) {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));
  const [, startTransition] = useTransition();

  function onDragEnd(event: DragEndEvent) {
    const activeId = String(event.active.id);
    const overId = event.over ? String(event.over.id) : "";
    if (!overId) return;
    const destination = columns.find((column) => column.status === overId) ?? columns.find((column) => column.tasks.some((task) => task.id === overId));
    if (!destination) return;
    const ids = destination.tasks.map((task) => task.id).filter((id) => id !== activeId);
    const index = ids.indexOf(overId);
    ids.splice(index < 0 ? ids.length : index, 0, activeId);
    startTransition(() => {
      void moveTaskAction(slug, projectId, destination.status, ids);
    });
  }

  return (
    <DndContext sensors={sensors} onDragEnd={onDragEnd}>
      <div className="flex gap-3 overflow-x-auto pb-4">
        {columns.map((column) => (
          <Column key={column.status} status={column.status} slug={slug} tasks={column.tasks} />
        ))}
      </div>
    </DndContext>
  );
}

function Column({ status, tasks, slug }: { status: keyof typeof TASK_STATUS_LABELS; tasks: Card[]; slug: string }) {
  const { setNodeRef, isOver } = useDroppable({ id: status });
  return (
    <section ref={setNodeRef} className={`w-72 shrink-0 rounded-xl bg-muted/70 p-3 ${isOver ? "ring-2 ring-ring" : ""}`}>
      <h2 className="mb-3 text-sm font-semibold">
        {TASK_STATUS_LABELS[status]} <span className="text-muted-foreground">{tasks.length}</span>
      </h2>
      <div className="space-y-2">
        {tasks.map((task) => (
          <TaskCard key={task.id} task={task} slug={slug} />
        ))}
      </div>
    </section>
  );
}

function TaskCard({ task, slug }: { task: Card; slug: string }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: task.id });
  const style = transform ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` } : undefined;
  return (
    <article ref={setNodeRef} style={style} className={`rounded-lg border border-border bg-card p-3 ${isDragging ? "opacity-60" : ""}`}>
      <button type="button" className="mb-2 cursor-grab text-xs text-muted-foreground" {...listeners} {...attributes}>
        جابه‌جایی
      </button>
      <Link href={`/w/${slug}/tasks/${task.id}`} className="block text-sm font-medium">
        {task.title}
      </Link>
      <div className="mt-2 text-xs text-muted-foreground">{TASK_PRIORITY_LABELS[task.priority]}</div>
    </article>
  );
}
