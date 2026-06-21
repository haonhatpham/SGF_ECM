export interface UserResponse {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  roles: string[];
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}
