"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { DrilldownRequest } from "../../../lib/drilldown/schema.ts";
import type { GameDetail, GameSummary, QueryStats } from "../types";

export type DrilldownResult =
  | {
      kind: "games";
      rows: GameSummary[];
      sql: string;
      params: Record<string, unknown>;
      stats: QueryStats;
    }
  | {
      kind: "game";
      rows: GameDetail[];
      sql: string;
      params: Record<string, unknown>;
      stats: QueryStats;
    };

type DrilldownState =
  | { status: "idle" }
  | { status: "loading"; label: string }
  | { status: "done"; label: string; result: DrilldownResult }
  | { status: "error"; label: string; message: string };

// Clique no gráfico -> /api/drilldown (sem LLM). Cada card tem o seu próprio
// AbortController: dá para cancelar a consulta enquanto ela roda.
export const useDrilldown = () => {
  const [state, setState] = useState<DrilldownState>({ status: "idle" });
  const controllerRef = useRef<AbortController | null>(null);

  const cancel = useCallback(() => {
    controllerRef.current?.abort();
    controllerRef.current = null;
    setState({ status: "idle" });
  }, []);

  const open = useCallback(async (label: string, request: DrilldownRequest) => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setState({ status: "loading", label });

    try {
      const response = await fetch("/api/drilldown", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(request),
        signal: controller.signal,
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? response.statusText);
      setState({ status: "done", label, result: body });
    } catch (error) {
      if (controller.signal.aborted) return;
      setState({
        status: "error",
        label,
        message: error instanceof Error ? error.message : String(error),
      });
    }
  }, []);

  useEffect(() => () => controllerRef.current?.abort(), []);

  return { state, open, cancel };
};

export type Drilldown = ReturnType<typeof useDrilldown>;
