export interface PermissionResponse {
  id: string;
  name: string;
  description: string | null;
  createdAt: string;
}

export interface PermissionLookupResponse {
  id: string;
  label: string;
}
