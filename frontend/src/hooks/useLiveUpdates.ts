import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";
import type { MonitorEvent, MonitorWithUptime } from "../api/types";

// Opens a WebSocket to the API. When the worker finishes a check, the server pushes an event here
// and we update the cached data in place, so the dashboard changes without a page refresh.
export function useLiveUpdates(onStatusChange: (event: MonitorEvent, monitorName: string) => void) {
  const queryClient = useQueryClient();
  const [connected, setConnected] = useState(false);
  const callback = useRef(onStatusChange);
  callback.current = onStatusChange;

  useEffect(() => {
    const socket = io({ withCredentials: true });
    socket.on("connect", () => setConnected(true));
    socket.on("disconnect", () => setConnected(false));

    socket.on("monitor:update", (event: MonitorEvent) => {
      const monitors = queryClient.getQueryData<MonitorWithUptime[]>(["monitors"]);
      queryClient.setQueryData<MonitorWithUptime[]>(["monitors"], (current) =>
        current?.map((m) =>
          m.id === event.monitorId
            ? { ...m, status: event.status, lastCheckedAt: event.checkedAt, lastResponseTimeMs: event.responseTimeMs }
            : m,
        ),
      );
      queryClient.invalidateQueries({ queryKey: ["monitor", event.monitorId] });
      if (event.statusChanged) {
        queryClient.invalidateQueries({ queryKey: ["monitors"] });
        // Notify only on real outages and recoveries, not on a new monitor's first PENDING -> UP check.
        if (event.status === "DOWN" || event.previousStatus === "DOWN") {
          const name = monitors?.find((m) => m.id === event.monitorId)?.name ?? "A monitor";
          callback.current(event, name);
        }
      }
    });

    return () => {
      socket.disconnect();
    };
  }, [queryClient]);

  return connected;
}
