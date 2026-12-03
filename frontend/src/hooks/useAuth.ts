import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router";
import { api } from "../api/client";
import type { User } from "../api/types";

export function useMe() {
  return useQuery({
    queryKey: ["me"],
    queryFn: () =>
      api<{ user: User }>("/auth/me")
        .then((res) => res.user)
        .catch(() => null), // 401 just means "not logged in"
    staleTime: Infinity,
  });
}

export function useAuthMutation(mode: "login" | "register") {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  return useMutation({
    mutationFn: (input: { name?: string; email: string; password: string }) =>
      api<{ user: User }>(`/auth/${mode}`, { method: "POST", body: input }),
    onSuccess: ({ user }) => {
      queryClient.setQueryData(["me"], user);
      navigate("/");
    },
  });
}

export function useLogout() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  return useMutation({
    mutationFn: () => api("/auth/logout", { method: "POST" }),
    onSuccess: () => {
      queryClient.clear();
      queryClient.setQueryData(["me"], null);
      navigate("/login");
    },
  });
}

export function useUpdateSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { statusSlug?: string; alertWebhookUrl?: string }) =>
      api<{ user: User }>("/settings", { method: "PATCH", body: input }),
    onSuccess: ({ user }) => queryClient.setQueryData(["me"], user),
  });
}

export function useTestAlert() {
  return useMutation({
    mutationFn: () => api<{ message: string }>("/settings/test-alert", { method: "POST" }),
  });
}
