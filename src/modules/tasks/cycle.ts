export type DependencyEdge = {
  taskId: string;
  dependsOnId: string;
};

export function wouldCreateCycle(edges: DependencyEdge[], taskId: string, dependsOnId: string) {
  if (taskId === dependsOnId) return true;

  const outgoing = new Map<string, string[]>();
  for (const edge of edges) {
    const next = outgoing.get(edge.taskId) ?? [];
    next.push(edge.dependsOnId);
    outgoing.set(edge.taskId, next);
  }

  const stack = [dependsOnId];
  const seen = new Set<string>();
  while (stack.length > 0) {
    const current = stack.pop();
    if (!current || seen.has(current)) continue;
    if (current === taskId) return true;
    seen.add(current);
    for (const next of outgoing.get(current) ?? []) stack.push(next);
  }
  return false;
}
