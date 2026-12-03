import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../api/client";
import type { Monitor, MonitorInput, MonitorStats, MonitorWithUptime } from "../api/types";

export function useMonitors() {
  return useQuery({
    queryKey: ["monitors"],
    queryFn: () => api<{ monitors: MonitorWithUptime[] }>("/monitors").then((res) => res.monitors),
    refetchInterval: 60_000, // live updates arrive over WebSocket; this is only a safety net
  });
}

export function useMonitorStats(id: string) {
  return useQuery({
    queryKey: ["monitor", id, "stats"],
    queryFn: () => api<MonitorStats>(`/monitors/${id}/stats`),
    refetchInterval: 60_000,
  });
}

export function useCreateMonitor() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: MonitorInput) => api<{ monitor: Monitor }>("/monitors", { method: "POST", body: input }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["monitors"] }),
  });
}

export function useUpdateMonitor(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: Partial<MonitorInput> & { isPaused?: boolean }) =>
      api<{ monitor: Monitor }>(`/monitors/${id}`, { method: "PATCH", body: input }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["monitors"] });
      queryClient.invalidateQueries({ queryKey: ["monitor", id] });
    },
  });
}

export function useDeleteMonitor() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api(`/monitors/${id}`, { method: "DELETE" }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["monitors"] }),
  });
}

export function useCheckNow(id: string) {
  return useMutation({
    mutationFn: () => api(`/monitors/${id}/check`, { method: "POST" }),
  });
}
