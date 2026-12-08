import { RegisterForm } from './register-form'

export const metadata = {
  title: 'Criar conta',
}

export default function RegisterPage() {
  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-8">
      <div className="w-full max-w-md rounded-lg border border-gray-300 bg-white p-6 shadow-sm dark:border-gray-700 dark:bg-gray-900">
        <h1 className="mb-6 text-2xl font-semibold text-gray-900 dark:text-gray-100">Criar conta</h1>
        <RegisterForm />
      </div>
    </main>
  )
}
