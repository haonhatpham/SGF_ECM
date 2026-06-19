export interface JwtPayload {
  sub: string;
  roles: string[];
  sid: string;
  iat?: number;
  exp?: number;
}
