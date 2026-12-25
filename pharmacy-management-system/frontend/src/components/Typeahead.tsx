import { useMemo, useState } from 'react'

type Option = { value: string; label: string; meta?: string }

export function Typeahead({
  value,
  options,
  placeholder,
  onChange,
  label,
}: {
  value: string
  options: Option[]
  placeholder?: string
  onChange: (option: Option | null, text: string) => void
  label?: string
}) {
  const [open, setOpen] = useState(false)
  const matches = useMemo(() => {
    const query = value.toLowerCase()
    return options.filter(option => `${option.label} ${option.meta ?? ''}`.toLowerCase().includes(query)).slice(0, 8)
  }, [options, value])

  return (
    <div className="ds-typeahead">
      {label && <span className="ds-typeahead-label">{label}</span>}
      <input
        value={value}
        placeholder={placeholder}
        onFocus={() => setOpen(true)}
        onChange={event => { onChange(null, event.target.value); setOpen(true) }}
        onBlur={() => window.setTimeout(() => setOpen(false), 150)}
      />
      {open && matches.length > 0 && (
        <div className="ds-typeahead-menu">
          {matches.map(option => (
            <button type="button" key={option.value} onMouseDown={event => event.preventDefault()} onClick={() => { onChange(option, option.label); setOpen(false) }}>
              <strong>{option.label}</strong>{option.meta && <small>{option.meta}</small>}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
