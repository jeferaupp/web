type PasswordFieldProps = {
  autoComplete: 'current-password' | 'new-password'
  minLength?: number
  visible: boolean
  disabled: boolean
  onToggle: () => void
}

export function PasswordField({ autoComplete, minLength, visible, disabled, onToggle }: PasswordFieldProps) {
  return (
    <div className="flex flex-col gap-1">
      <label className="text-sm font-medium text-gray-900 dark:text-gray-100" htmlFor="password">Senha</label>
      <div className="flex gap-2">
        {/* Visível, o campo vira texto: sem corretor nem autocorreção sobre a senha. */}
        <input
          id="password"
          name="password"
          type={visible ? 'text' : 'password'}
          autoComplete={autoComplete}
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          required
          minLength={minLength}
          className="w-full min-w-0 rounded-md border border-gray-500 bg-white px-3 py-2 text-base text-gray-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 dark:border-gray-400 dark:bg-gray-950 dark:text-gray-100 dark:focus-visible:outline-blue-400"
        />
        <button
          type="button"
          aria-controls="password"
          aria-label={visible ? 'Ocultar senha' : 'Mostrar senha'}
          className="shrink-0 cursor-pointer rounded-md border border-gray-500 px-3 py-2 text-sm font-medium text-gray-900 hover:bg-gray-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:cursor-not-allowed disabled:opacity-60 dark:border-gray-400 dark:text-gray-100 dark:hover:bg-gray-800 dark:focus-visible:outline-blue-400"
          disabled={disabled}
          onClick={onToggle}
        >
          {visible ? 'Ocultar' : 'Mostrar'}
        </button>
      </div>
    </div>
  )
}
