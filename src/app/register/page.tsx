import { RegisterForm } from './register-form'

export const metadata = {
  title: 'Criar conta',
}

export default function RegisterPage() {
  return (
    <main>
      <h1>Criar conta</h1>
      <RegisterForm />
    </main>
  )
}
