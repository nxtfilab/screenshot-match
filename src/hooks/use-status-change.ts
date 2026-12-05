import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";

import { describeError, fmtDateTime } from "@/lib/format";
import type { Task, TaskDetail } from "@/lib/ops-models";
import { taskQuery, tasksQuery } from "@/lib/ops-queries";
import { STATUS_LABEL, type TaskStatus } from "@/lib/ops-types";
import { updateTaskStatus } from "@/lib/ops.functions";

export type ActionNotice = { kind: "ok" | "error"; text: string } | null;

/**
 * Changes a task's status with an optimistic update. On failure the previous state is restored
 * and the classified error is shown; on success the confirmation names the actor and server time.
 */
export function useStatusChange(fallbackName: string) {
  const qc = useQueryClient();
  const run = useServerFn(updateTaskStatus);
  const [notice, setNotice] = useState<ActionNotice>(null);

  const mutation = useMutation({
    mutationFn: (v: { taskId: string; status: TaskStatus }) => run({ data: v }),
    onMutate: async (v) => {
      setNotice(null);
      const listKey = tasksQuery().queryKey;
      const detailKey = taskQuery(v.taskId).queryKey;
      await qc.cancelQueries({ queryKey: listKey });
      await qc.cancelQueries({ queryKey: detailKey });
      const prevList = qc.getQueryData<Task[]>(listKey);
      const prevDetail = qc.getQueryData<TaskDetail>(detailKey);
      if (prevList) qc.setQueryData<Task[]>(listKey, prevList.map((t) => (t.id === v.taskId ? { ...t, status: v.status } : t)));
      if (prevDetail) qc.setQueryData<TaskDetail>(detailKey, { ...prevDetail, task: { ...prevDetail.task, status: v.status } });
      return { prevList, prevDetail };
    },
    onError: (error, v, ctx) => {
      if (ctx?.prevList) qc.setQueryData(tasksQuery().queryKey, ctx.prevList);
      if (ctx?.prevDetail) qc.setQueryData(taskQuery(v.taskId).queryKey, ctx.prevDetail);
      setNotice({ kind: "error", text: describeError(error) });
    },
    onSuccess: (result, v) => {
      setNotice({
        kind: "ok",
        text: `Task marked ${STATUS_LABEL[v.status]} by ${result.actor_name ?? fallbackName} at ${fmtDateTime(result.server_time)}.`,
      });
    },
    onSettled: (_r, _e, v) => {
      void qc.invalidateQueries({ queryKey: ["tasks"] });
      void qc.invalidateQueries({ queryKey: ["task", v.taskId] });
      void qc.invalidateQueries({ queryKey: ["milestones"] });
      void qc.invalidateQueries({ queryKey: ["workstreams"] });
      void qc.invalidateQueries({ queryKey: ["activity"] });
      void qc.invalidateQueries({ queryKey: ["audit"] });
    },
  });

  return { change: mutation.mutate, pending: mutation.isPending, notice, setNotice };
}
