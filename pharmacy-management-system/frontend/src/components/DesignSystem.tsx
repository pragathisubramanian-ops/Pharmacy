import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from 'react'

export function Button({ children, variant = 'primary', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'danger' }) {
  return <button className={`ds-button ds-button-${variant}`} {...props}>{children}</button>
}

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input className="ds-input" {...props} />
}

export function StatusBadge({ tone = 'neutral', children }: { tone?: 'success' | 'warning' | 'danger' | 'neutral'; children: ReactNode }) {
  return <span className={`ds-badge ds-badge-${tone}`}>{children}</span>
}

export function EmptyState({ title, description }: { title: string; description: string }) {
  return <div className="ds-empty"><strong>{title}</strong><span>{description}</span></div>
}

export function Spinner() {
  return <span className="ds-spinner" aria-label="Loading" />
}
