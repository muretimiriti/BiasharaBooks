import { LoginForm } from "./LoginForm";

export default function LoginPage() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6 p-16">
      <h1 className="text-xl font-semibold">Sign in to BiasharaBooks</h1>
      <LoginForm />
    </div>
  );
}
