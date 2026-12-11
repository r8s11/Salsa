import type { QueryClient } from "@tanstack/react-query";
import { supabase } from "../../../lib/supabase";

export type SceneMetro = { slug: string; name: string };
export type SceneThread = {
  id: string;
  metro: string;
  title: string;
  body: string;
  author_label: string;
  created_at: string;
};
export type SceneReply = { id: string; body: string; author_label: string; created_at: string };

export function clearSceneCache(queryClient: QueryClient) {
  queryClient.removeQueries({ queryKey: ["scene"] });
}

// Reads always reach the server; cached data is never an authorization decision.
export function createSceneRepository(queryClient: QueryClient, userId: string) {
  async function call<T>(name: string, args?: Record<string, string>): Promise<T> {
    const { data, error, status } = await supabase.rpc(name, args);
    if (error) throw { ...error, status };
    return data as T;
  }

  async function read<T>(key: string[], name: string, args?: Record<string, string>) {
    try {
      return await queryClient.fetchQuery({
        queryKey: ["scene", userId, ...key],
        queryFn: () => call<T>(name, args),
        staleTime: 0,
        retry: false,
      });
    } catch (error) {
      clearOnDenial(error);
      throw error;
    }
  }
  function clearOnDenial(error: unknown) {
    if (typeof error !== "object" || error === null) return;
    const failure = error as { code?: string; status?: number };
    if (failure.code === "42501" || failure.status === 401 || failure.status === 403) {
      clearSceneCache(queryClient);
    }
  }

  async function write<T>(name: string, args: Record<string, string>) {
    try {
      const result = await call<T>(name, args);
      clearSceneCache(queryClient);
      return result;
    } catch (error) {
      clearOnDenial(error);
      throw error;
    }
  }
  return {
    listMetros: () => read<SceneMetro[]>(["metros"], "scene_metros"),
    getLabel: () => read<string | null>(["label"], "scene_get_label"),
    setLabel: (label: string) => write<string>("scene_set_label", { p_label: label }),
    listThreads: (metro: string) =>
      read<SceneThread[]>(["threads", metro], "scene_list_threads", { p_metro: metro }),
    getThread: async (metro: string, threadId: string) => {
      const rows = await read<SceneThread[]>(["thread", metro, threadId], "scene_get_thread", {
        p_metro: metro,
        p_thread_id: threadId,
      });
      return rows[0] ?? null;
    },
    listReplies: (metro: string, threadId: string) =>
      read<SceneReply[]>(["replies", metro, threadId], "scene_list_replies", {
        p_metro: metro,
        p_thread_id: threadId,
      }),
    searchThreads: (metro: string, query: string) =>
      read<SceneThread[]>(["search", metro, query], "scene_search_threads", {
        p_metro: metro,
        p_query: query,
      }),
    createThread: (metro: string, title: string, body: string) =>
      write<string>("scene_create_thread", { p_metro: metro, p_title: title, p_body: body }),
    createReply: (metro: string, threadId: string, body: string) =>
      write<string>("scene_create_reply", { p_metro: metro, p_thread_id: threadId, p_body: body }),
  };
}
