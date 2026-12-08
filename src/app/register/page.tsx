import { RegisterForm } from './register-form'

export const metadata = {
  title: 'Criar conta',
}

export default function RegisterPage() {
  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-8">
      <div className="w-full max-w-md rounded-lg border border-gray-300 bg-white p-6 shadow-sm">
        <h1 className="mb-6 text-2xl font-semibold text-gray-900">Criar conta</h1>
        <RegisterForm />
      </div>
    </main>
  )
}
