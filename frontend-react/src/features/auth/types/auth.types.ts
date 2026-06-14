export interface LoginInput {
  email: string;
  password: string;
}

export interface User {
  id: string;
  email: string;
  fullName: string;
  roles: string[];
}

export interface LoginData {
  accessToken: string;
  user: User;
}
