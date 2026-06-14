import { LoginForm } from '../components/LoginForm';

export default function LoginPage() {
  return (
    <div className="w-full max-w-sm rounded-xl bg-white p-8 shadow-md">
      <h1 className="mb-1 text-2xl font-bold text-gray-900">Đăng nhập</h1>
      <p className="mb-6 text-sm text-gray-500">Restaurant ECM</p>
      <LoginForm />
    </div>
  );
}
