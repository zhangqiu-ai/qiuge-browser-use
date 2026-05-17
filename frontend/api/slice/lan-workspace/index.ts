import { myAxios } from "../../../common/utils";

export interface LanWorkspaceIdentity {
  workspaceInstanceId: string;
  name: string;
  fingerprint: string;
  joinPolicy: "invite_approval";
  offlinePolicy: "invite_approval" | "disabled";
  invitationConfigured: boolean;
}

export interface LanWorkspaceMember {
  id: string;
  user_id?: string | null;
  identity_source: "cloud" | "offline" | "local";
  account_id?: string | null;
  email?: string | null;
  username?: string | null;
  display_name?: string | null;
  role_key: "owner" | "admin" | "member";
  status: "active" | "disabled";
  last_seen_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface LanWorkspaceJoinRequest {
  id: string;
  identity_source: "cloud" | "offline" | "local";
  account_id?: string | null;
  email?: string | null;
  username?: string | null;
  display_name?: string | null;
  device_key?: string | null;
  device_name?: string | null;
  platform?: string | null;
  status: "pending" | "approved" | "rejected";
  requested_at: string;
}

export const lanWorkspaceApi = {
  identity: async (baseURL?: string) => {
    const response = await myAxios.get<LanWorkspaceIdentity>(
      "/api/v1/workspace/identity",
      baseURL ? { baseURL } : undefined,
    );
    return response.data;
  },

  settings: async () => {
    const response = await myAxios.get<LanWorkspaceIdentity>(
      "/api/v1/workspace/settings",
    );
    return response.data;
  },

  updateSettings: async (data: {
    name?: string;
    offlinePolicy?: "invite_approval" | "disabled";
  }) => {
    const response = await myAxios.patch<LanWorkspaceIdentity>(
      "/api/v1/workspace/settings",
      data,
    );
    return response.data;
  },

  regenerateInvitation: async () => {
    const response = await myAxios.post<{ invitationCode: string }>(
      "/api/v1/workspace/invitations/regenerate",
    );
    return response.data;
  },

  joinRequests: async () => {
    const response = await myAxios.get<{ data: LanWorkspaceJoinRequest[] }>(
      "/api/v1/workspace/join-requests",
    );
    return response.data.data;
  },

  approveJoinRequest: async (id: string) => {
    const response = await myAxios.post<{ data: LanWorkspaceMember }>(
      `/api/v1/workspace/join-requests/${id}/approve`,
    );
    return response.data.data;
  },

  rejectJoinRequest: async (id: string, note?: string) => {
    const response = await myAxios.post<{ ok: true }>(
      `/api/v1/workspace/join-requests/${id}/reject`,
      { note },
    );
    return response.data;
  },

  members: async () => {
    const response = await myAxios.get<{ data: LanWorkspaceMember[] }>(
      "/api/v1/workspace/members",
    );
    return response.data.data;
  },

  updateMember: async (
    id: string,
    data: { status?: "active" | "disabled"; roleKey?: string },
  ) => {
    const response = await myAxios.patch<{ data: LanWorkspaceMember }>(
      `/api/v1/workspace/members/${id}`,
      data,
    );
    return response.data.data;
  },
};
