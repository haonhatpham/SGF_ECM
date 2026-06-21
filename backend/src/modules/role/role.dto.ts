export interface RoleLookupResponse {
  id: string;
  label: string;
}

export interface RoleResponse {
  id: string;
  name: string;
  permissions: string[];
}
